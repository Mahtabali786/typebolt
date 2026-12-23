import { randomUUID } from "node:crypto";

import {
  analyticsKeysSchema,
  analyticsOverviewSchema,
  buildTest,
  DEFAULT_TEST_SETUP,
  importedGuestTestsSchema,
  MAX_GUEST_TESTS,
  normalizeSetup,
  TypingEngine,
  type GuestTestUpload,
} from "@typinglab/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { createApp } from "../../app.js";
import { prisma } from "../../services/database.js";
import { TestClient } from "../../test/client.js";
import { startTestServer, type TestServer } from "../../test/http.js";
import { streakOf } from "../achievements/achievements.engine.js";
import { leaderboardRepository } from "../leaderboard/leaderboard.repository.js";
import { usersRepository } from "../users/users.repository.js";

let server: TestServer;
let browser: TestClient;
let userId: string;
const run = randomUUID().slice(0, 8);
const email = `import_${run}@example.test`;
const guests: string[] = [];

const SECONDS = 15;
const setup = normalizeSetup({ ...DEFAULT_TEST_SETUP, mode: "time", seconds: SECONDS });

/** A 15-second test as a visitor's browser keeps it. `even` types like a script. */
function typed(seed: number, { even = false, daysAgo = 0 } = {}): GuestTestUpload {
  const engine = new TypingEngine(buildTest(setup, seed).engine);
  let at = 1000;
  for (let index = 0; engine.status !== "finished" && index < 5000; index++) {
    const { words, cursor } = engine.snapshot(at);
    const word = words[cursor.word];
    if (!word) break;
    engine.insert(word.chars[cursor.char]?.char ?? word.separator, at);
    at += even ? 120 : 110 + (index % 7) * 9;
    engine.tick(at);
  }
  return {
    id: randomUUID(),
    setup,
    seed,
    finishedAt: new Date(Date.now() - daysAgo * 86_400_000).toISOString(),
    events: [...engine.events],
  };
}

async function send(tests: GuestTestUpload[], client = browser) {
  const response = await client.post("/tests/import", { tests });
  if (response.status !== 200) return { status: response.status, imported: 0 };
  const body = z.object({ data: importedGuestTestsSchema }).parse(await response.json());
  return { status: 200, ...body.data };
}

beforeAll(async () => {
  server = await startTestServer(createApp());
  browser = await new TestClient(server.baseUrl).prime();
  const response = await browser.post("/auth/register", {
    email,
    username: `import_${run}`,
    password: "correct horse battery",
  });
  expect(response.status).toBe(201);
  userId = (await prisma.user.findUniqueOrThrow({ where: { email }, select: { id: true } })).id;
});

afterAll(async () => {
  await prisma.user.deleteMany({ where: { OR: [{ email }, { id: { in: guests } }] } });
  await server.close();
});

describe("tests typed before signing up", () => {
  const first = typed(11, { daysAgo: 1 });

  it("are re-scored and join the player's history and key statistics, once", async () => {
    expect(await send([first, typed(12)])).toEqual({ status: 200, imported: 2 });
    expect(await send([first])).toEqual({ status: 200, imported: 0 });

    const overview = z
      .object({ data: analyticsOverviewSchema })
      .parse(await (await browser.get("/analytics/overview?range=30d")).json()).data;
    expect(overview.current.tests).toBe(2);
    expect(overview.timeline).toHaveLength(2);
    const keys = z
      .object({ data: analyticsKeysSchema })
      .parse(await (await browser.get("/analytics/keys?range=30d")).json()).data;
    expect(keys.keys.length).toBeGreaterThan(5);
  });

  it("don't reach anything public or earned", async () => {
    const board = await leaderboardRepository.speedRanking({
      mode: "TIME",
      language: "en",
      length: SECONDS,
      from: null,
    });
    expect(board.some((row) => row.user_id === userId)).toBe(false);
    expect((await usersRepository.testStats(userId))[0]?.tests).toBe(0);
    expect(await streakOf(userId)).toBe(0);
    expect(await prisma.personalRecord.count({ where: { userId } })).toBe(0);
    expect((await browser.post(`/tests/${first.id}/share`, {})).status).toBe(409);
  });

  it("are left out when they don't replay or look scripted", async () => {
    const wrongText = { ...typed(13), seed: 14 };
    // A word test ends on its last word; cut short, it never ends.
    const words = normalizeSetup({ ...setup, mode: "words", wordCount: 10 });
    const unfinished = { ...typed(15), setup: words };
    unfinished.events = unfinished.events.slice(0, 5);
    expect((await send([typed(16, { even: true }), unfinished])).imported).toBe(0);
    // Another seed's text: the letters don't match, so at best it is a test full of errors.
    const before = await prisma.typingAttempt.count({ where: { userId } });
    const { imported } = await send([wrongText]);
    expect(await prisma.typingAttempt.count({ where: { userId } })).toBe(before + imported);
  });

  it("stop at one browser's worth, and never touch another player's test", async () => {
    const other = await new TestClient(server.baseUrl).prime();
    const session = await other.post("/auth/guest", {});
    const { data } = z
      .object({ data: z.object({ user: z.object({ id: z.uuid() }) }) })
      .parse(await session.json());
    guests.push(data.user.id);
    expect((await send([typed(17)], other)).status).toBe(403);

    await send(Array.from({ length: MAX_GUEST_TESTS }, (_, index) => typed(100 + index)));
    await send([typed(200)]);
    expect(await prisma.typingAttempt.count({ where: { userId, status: "COMPLETED" } })).toBe(
      MAX_GUEST_TESTS,
    );
  });
});
