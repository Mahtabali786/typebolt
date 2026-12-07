import { randomInt, randomUUID } from "node:crypto";

import {
  buildTest,
  currentChallengesSchema,
  issuedTestSchema,
  submittedTestSchema,
  TypingEngine,
  type IssuedTest,
  type EngineEvent,
  type TestSetup,
} from "@typinglab/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { createApp } from "../../app.js";
import { prisma } from "../../services/database.js";
import { TestClient } from "../../test/client.js";
import { startTestServer, type TestServer } from "../../test/http.js";
import { getCurrentChallenges, startChallenge } from "./challenges.service.js";

let server: TestServer;
let browser: TestClient;
let userId: string;
const run = randomUUID().slice(0, 8);
const email = `challenge_${run}@example.test`;
const username = `challenge_${run}`;

const DAY_MS = 86_400_000;
/**
 * Only one challenge may exist per period and start date, so the test schedules its own
 * on a random Monday far in the future and plays them with the service's clock set there.
 */
const monday = new Date(Date.UTC(2100, 0, 4) + randomInt(0, 20_000) * 7 * DAY_MS);
const midweek = new Date(monday.getTime() + 3 * DAY_MS + 9 * 3_600_000);
const criteria = { minWpm: 40, minAccuracy: 90 };
const XP_REWARD = 75;
const challengeIds: string[] = [];

const data = <T extends z.ZodType>(schema: T) => z.object({ data: schema });

/** Types the text with a pause of about `step` ms between keys. */
function play(setup: TestSetup, seed: number, step: number): EngineEvent[] {
  const built = buildTest(setup, seed);
  const engine = new TypingEngine(built.engine);
  let at = 1000;
  let index = 0;
  while (engine.status !== "finished") {
    const snapshot = engine.snapshot(at);
    const word = snapshot.words[snapshot.cursor.word];
    if (!word) break;
    engine.insert(word.chars[snapshot.cursor.char]?.char ?? word.separator, at);
    at += step + (index++ % 5) * 7;
  }
  return [...engine.events];
}

async function createChallenge(period: "DAILY" | "WEEKLY", startsOn: Date) {
  const row = await prisma.dailyChallenge.create({
    data: {
      period,
      startsOn,
      title: `${period} ${run}`,
      description: "Flow test",
      languageCode: "en",
      testConfig: { mode: "words", wordCount: 10 },
      criteria,
      xpReward: XP_REWARD,
    },
  });
  challengeIds.push(row.id);
  return row.id;
}

/** Submits through the HTTP endpoint; started sessions are backdated to fit the typing. */
async function submit(session: IssuedTest, step: number, flags: string[] = []) {
  await prisma.typingAttempt.update({
    where: { id: session.attemptId },
    data: { startedAt: new Date(Date.now() - 10 * 60_000) },
  });
  const response = await browser.post(`/tests/${session.attemptId}/submit`, {
    events: play(session.setup, session.seed, step),
    flags,
  });
  expect(response.status).toBe(200);
  return data(submittedTestSchema).parse(await response.json()).data;
}

const xp = async () =>
  (await prisma.userProfile.findUniqueOrThrow({ where: { userId }, select: { xp: true } })).xp;

/** XP the achievements unlocked by a submission paid (so the challenge share can be isolated). */
async function achievementXp(codes: string[]) {
  const rows = await prisma.achievement.findMany({
    where: { code: { in: codes } },
    select: { xpReward: true },
  });
  return rows.reduce((sum, row) => sum + row.xpReward, 0);
}

let weeklyId: string;
let dailyId: string;

beforeAll(async () => {
  server = await startTestServer(createApp());
  browser = await new TestClient(server.baseUrl).prime();
  expect(
    (await browser.post("/auth/register", { email, username, password: "correct horse battery" }))
      .status,
  ).toBe(201);
  userId = (await prisma.user.findUniqueOrThrow({ where: { email }, select: { id: true } })).id;
  weeklyId = await createChallenge("WEEKLY", monday);
  dailyId = await createChallenge("DAILY", monday);
});

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email } });
  await prisma.dailyChallenge.deleteMany({ where: { id: { in: challengeIds } } });
  await server.close();
});

describe("challenges", () => {
  it("lists the running daily and weekly challenge", async () => {
    const onMonday = await getCurrentChallenges(undefined, new Date(monday.getTime() + 60_000));
    expect(onMonday.daily?.id).toBe(dailyId);
    expect(onMonday.weekly?.id).toBe(weeklyId);
    expect(onMonday.daily?.progress).toBeNull();
    expect(onMonday.weekly?.criteria).toEqual(criteria);
    expect(onMonday.weekly?.endsAt).toBe(new Date(monday.getTime() + 7 * DAY_MS).toISOString());

    // Midweek the daily one is over; the weekly one still runs.
    const later = await getCurrentChallenges(userId, midweek);
    expect(later.daily).toBeNull();
    expect(later.weekly?.progress).toEqual({ attempted: false, passed: false });
  });

  it("serves the current challenges over HTTP, signed in or not", async () => {
    const response = await browser.get("/challenges/current");
    expect(response.status).toBe(200);
    const current = data(currentChallengesSchema).parse(await response.json()).data;
    for (const challenge of [current.daily, current.weekly]) {
      if (challenge) expect(challenge.progress).not.toBeNull();
    }
  });

  it("refuses a challenge that isn't running", async () => {
    // Over HTTP, with the real clock: the test's challenges start decades from now.
    const response = await browser.post(`/challenges/${weeklyId}/start`, {});
    expect(response.status).toBe(409);
    // The daily one ended on Monday night.
    await expect(startChallenge(userId, dailyId, midweek)).rejects.toMatchObject({
      code: "CONFLICT",
    });
    // Not yet started.
    await expect(
      startChallenge(userId, weeklyId, new Date(monday.getTime() - 1)),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    expect(await prisma.challengeAttempt.count({ where: { userId } })).toBe(0);
  });

  it("fails a slow run and pays nothing", async () => {
    const before = await xp();
    const session = await startChallenge(userId, weeklyId, midweek);
    expect(session.setup.mode).toBe("words");
    expect(session.challenge).toMatchObject({ id: weeklyId, criteria, xpReward: XP_REWARD });

    // ~20 WPM, under the 40 WPM minimum.
    const submitted = await submit(session, 600);
    expect(submitted.integrity.status).toBe("VERIFIED");
    expect(submitted.challenge).toMatchObject({
      challengeId: weeklyId,
      period: "WEEKLY",
      passed: false,
      xpAwarded: 0,
    });
    expect(await xp()).toBe(
      before + (await achievementXp(submitted.achievements.map((a) => a.code))),
    );
  });

  it("never passes a flagged run", async () => {
    const session = await startChallenge(userId, weeklyId, midweek);
    const submitted = await submit(session, 110, ["paste"]);
    expect(submitted.integrity.status).toBe("FLAGGED");
    expect(submitted.challenge).toMatchObject({ passed: false, xpAwarded: 0 });
  });

  it("passes a fast run and pays the reward once", async () => {
    const before = await xp();
    const first = await submit(await startChallenge(userId, weeklyId, midweek), 110);
    expect(first.challenge).toMatchObject({ passed: true, xpAwarded: XP_REWARD });
    const afterFirst = await xp();
    expect(afterFirst).toBe(
      before + XP_REWARD + (await achievementXp(first.achievements.map((a) => a.code))),
    );

    const second = await submit(await startChallenge(userId, weeklyId, midweek), 110);
    expect(second.challenge).toMatchObject({ passed: true, xpAwarded: 0 });
    expect(await xp()).toBe(
      afterFirst + (await achievementXp(second.achievements.map((a) => a.code))),
    );

    const rows = await prisma.challengeAttempt.findMany({
      where: { userId, challengeId: weeklyId },
      select: { passed: true, rewarded: true },
    });
    expect(rows).toHaveLength(4);
    expect(rows.filter((row) => row.rewarded)).toHaveLength(1);
    expect(rows.filter((row) => row.passed)).toHaveLength(2);
  });

  it("reports the player's record", async () => {
    const current = await getCurrentChallenges(userId, midweek);
    expect(current.weekly?.progress).toEqual({ attempted: true, passed: true });
  });

  it("leaves the verdict null on regular tests", async () => {
    const response = await browser.post("/tests", { setup: { mode: "words", wordCount: 10 } });
    const issued = data(issuedTestSchema).parse(await response.json()).data;
    expect((await submit(issued, 110)).challenge).toBeNull();
  });
});
