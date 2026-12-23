import { randomUUID } from "node:crypto";

import {
  analyticsErrorsSchema,
  analyticsKeysSchema,
  analyticsOverviewSchema,
  buildTest,
  DEFAULT_TEST_SETUP,
  issuedTestSchema,
  personalBestSchema,
  publicResultCardSchema,
  submittedTestSchema,
  TypingEngine,
  typingDnaSchema,
  type EngineEvent,
  type IssuedTest,
  type TestSetup,
} from "@typinglab/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { createApp } from "../../app.js";
import { prisma } from "../../services/database.js";
import { TestClient } from "../../test/client.js";
import { startTestServer, type TestServer } from "../../test/http.js";

let server: TestServer;
let browser: TestClient;
const run = randomUUID().slice(0, 8);
const email = `flow_${run}@example.test`;

const data = <T extends z.ZodType>(schema: T) => z.object({ data: schema });

/** Plays a test like a person: one keystroke per `step` ms, mistyping where asked. */
function play(
  issued: IssuedTest,
  { step = 120, typo = -1 } = {},
): { events: EngineEvent[]; wpm: number } {
  const built = buildTest(issued.setup, issued.seed);
  const engine = new TypingEngine(built.engine);
  let at = 1000;
  let index = 0;
  while (engine.status !== "finished") {
    const snapshot = engine.snapshot(at);
    const word = snapshot.words[snapshot.cursor.word];
    if (!word) break;
    const next = word.chars[snapshot.cursor.char]?.char ?? word.separator;
    engine.insert(index === typo ? "#" : next, at);
    at += step + (index % 7) * 9; // human-like uneven rhythm
    index++;
  }
  return { events: [...engine.events], wpm: engine.result().wpm };
}

/**
 * Issues a test and, unless `realTime` is set, backdates it by ten minutes: the simulated
 * typist "types" in milliseconds, and the server rightly flags a test that claims to have
 * lasted longer than the time since it was issued.
 */
async function issue(
  setup: Partial<TestSetup>,
  seed?: number,
  { realTime = false } = {},
): Promise<IssuedTest> {
  const response = await browser.post("/tests", {
    setup: { ...DEFAULT_TEST_SETUP, ...setup },
    ...(seed !== undefined && { seed }),
  });
  expect(response.status).toBe(201);
  const issued = data(issuedTestSchema).parse(await response.json()).data;
  if (!realTime) {
    await prisma.typingAttempt.update({
      where: { id: issued.attemptId },
      data: { startedAt: new Date(Date.now() - 10 * 60_000) },
    });
  }
  return issued;
}

async function submit(attemptId: string, events: EngineEvent[], flags: string[] = []) {
  return browser.post(`/tests/${attemptId}/submit`, { events, flags });
}

beforeAll(async () => {
  server = await startTestServer(createApp());
  browser = await new TestClient(server.baseUrl).prime();
  const response = await browser.post("/auth/register", {
    email,
    username: `flow_${run}`,
    password: "correct horse battery",
  });
  expect(response.status).toBe(201);
});

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email } });
  await server.close();
});

describe("issuing and submitting tests", () => {
  const words = { mode: "words" as const, wordCount: 25 };
  let first: IssuedTest;

  it("re-scores the event log on the server and matches the client's engine", async () => {
    first = await issue(words);
    const { events, wpm } = play(first, { typo: 3 });
    const response = await submit(first.attemptId, events);
    expect(response.status).toBe(200);
    const body = data(submittedTestSchema).parse(await response.json()).data;
    expect(body.result.wpm).toBeCloseTo(wpm, 10);
    // The typo, and the space that ends the word it left wrong.
    expect(body.result.errors).toBe(2);
    expect(body.integrity).toEqual({ status: "VERIFIED", flags: [] });
    expect(body.personalBest).toMatchObject({ comparable: true, isNew: true, previous: null });
  });

  it("refuses a second submission of the same test", async () => {
    const { events } = play(first);
    expect((await submit(first.attemptId, events)).status).toBe(409);
  });

  it("keeps the record when a slower result arrives and replaces it with a faster one", async () => {
    const slower = await issue(words);
    const slowRun = await submit(slower.attemptId, play(slower, { step: 400 }).events);
    expect(data(submittedTestSchema).parse(await slowRun.json()).data.personalBest).toMatchObject({
      isNew: false,
      previous: expect.objectContaining({ wpm: expect.any(Number) as unknown }) as unknown,
    });

    const faster = await issue(words);
    const fastRun = await submit(faster.attemptId, play(faster, { step: 60 }).events);
    expect(data(submittedTestSchema).parse(await fastRun.json()).data.personalBest.isNew).toBe(
      true,
    );
  });

  it("flags a result that claims more time than has passed since the test was issued", async () => {
    const issued = await issue({ mode: "words", wordCount: 10 }, undefined, { realTime: true });
    const response = await submit(issued.attemptId, play(issued).events);
    const body = data(submittedTestSchema).parse(await response.json()).data;
    expect(body.integrity.flags).toContain("TIMING_IMPOSSIBLE");
    expect(body.personalBest.comparable).toBe(false);
  });

  it("rejects an event log that does not complete the issued text", async () => {
    const issued = await issue(words);
    const { events } = play(issued);
    const response = await submit(issued.attemptId, events.slice(0, 10));
    expect(response.status).toBe(422);
  });

  it("rejects a test typed in zero time instead of failing to store it", async () => {
    const issued = await issue(words);
    const { events } = play(issued);
    const instant = events.map((event) => ("at" in event ? { ...event, at: 1000 } : event));
    const response = await submit(issued.attemptId, instant);
    expect(response.status).toBe(422);
  });

  it("rejects appended text that differs from what the server would generate", async () => {
    const issued = await issue({ mode: "time", seconds: 15 });
    const { events } = play(issued);
    const tampered: EngineEvent[] = [{ type: "append", text: " a a a a a" }, ...events];
    expect((await submit(issued.attemptId, tampered)).status).toBe(422);
  });

  it("flags a pasted result and keeps it out of records and key statistics", async () => {
    const presses = async () =>
      (
        await prisma.keyPerformance.aggregate({
          where: { user: { email } },
          _sum: { presses: true },
        })
      )._sum.presses ?? 0;
    const before = await presses();
    const issued = await issue({ mode: "words", wordCount: 10 });
    const response = await submit(issued.attemptId, play(issued).events, ["paste"]);
    expect(await presses()).toBe(before);
    const body = data(submittedTestSchema).parse(await response.json()).data;
    expect(body.integrity).toEqual({ status: "FLAGGED", flags: ["PASTE_DETECTED"] });
    expect(body.personalBest).toMatchObject({ comparable: false, isNew: false });
    expect((await browser.post(`/tests/${issued.attemptId}/share`)).status).toBe(409);
  });

  it("replays the same text for a retry with the same seed", async () => {
    const again = await issue(words, first.seed);
    expect(buildTest(again.setup, again.seed).engine.text).toBe(
      buildTest(first.setup, first.seed).engine.text,
    );
  });

  it("stores daily key and letter-pair statistics by mode", async () => {
    const rows = await prisma.keyPerformance.groupBy({
      by: ["kind", "mode"],
      where: { user: { email } },
      _count: { _all: true },
    });
    expect(rows.map((row) => `${row.kind}:${row.mode}`).sort()).toEqual(
      ["BIGRAM:TIME", "BIGRAM:WORDS", "KEY:TIME", "KEY:WORDS"]
        .filter((entry) => entry.endsWith("WORDS"))
        .sort(),
    );
  });
});

describe("analytics", () => {
  it("overview aggregates completed tests with a previous-period comparison", async () => {
    const response = await browser.get("/analytics/overview?range=7d&mode=words");
    const body = data(analyticsOverviewSchema).parse(await response.json()).data;
    // The three verified 25-word runs; the flagged 10-word runs (paste, timing) don't count.
    expect(body.current.tests).toBe(3);
    expect(body.previous?.tests).toBe(0);
    expect(body.timeline).toHaveLength(1);
    expect(body.characters.correct).toBeGreaterThan(0);
    expect(body.consistencyBands.reduce((sum, band) => sum + band.tests, 0)).toBe(3);
  });

  it("filters by mode", async () => {
    const response = await browser.get("/analytics/overview?range=7d&mode=code");
    expect(data(analyticsOverviewSchema).parse(await response.json()).data.current.tests).toBe(0);
  });

  it("key analytics come from the daily aggregate", async () => {
    const body = data(analyticsKeysSchema).parse(
      await (await browser.get("/analytics/keys?range=30d")).json(),
    ).data;
    expect(body.keys.length).toBeGreaterThan(5);
    const total = body.keys.reduce((sum, key) => sum + key.presses, 0);
    expect(total).toBeGreaterThan(100);
    expect(body.keys.every((key) => key.accuracy >= 0 && key.accuracy <= 100)).toBe(true);
    // What the keys cost comes from the results themselves, and adds up.
    const { impact } = body;
    expect(impact?.tests).toBeGreaterThan(0);
    const cost = impact?.keys.reduce((sum, key) => sum + key.totalWpm, 0) ?? NaN;
    expect(cost).toBeCloseTo(impact?.recoverableWpm ?? NaN, 6);
    expect(impact?.potentialWpm).toBeCloseTo((impact?.currentWpm ?? NaN) + cost, 6);
  });

  it("error patterns classify word mistakes", async () => {
    const body = data(analyticsErrorsSchema).parse(
      await (await browser.get("/analytics/errors?range=all")).json(),
    ).data;
    expect(body.analysed).toBeGreaterThan(0);
    // The typo's kind depends on where the random text puts it (a letter or a space).
    expect(body.kinds.some((kind) => ["substitution", "insertion"].includes(kind.kind))).toBe(true);
  });

  it("personal bests list the best comparable result per configuration", async () => {
    const body = data(z.array(personalBestSchema)).parse(
      await (await browser.get("/analytics/personal-bests")).json(),
    ).data;
    expect(body).toHaveLength(1);
    expect(body[0]?.label).toMatch(/25 words/);
  });

  it("Typing DNA summarises the profile", async () => {
    const body = data(typingDnaSchema).parse(
      await (await browser.get("/analytics/dna")).json(),
    ).data;
    expect(body.tests).toBeGreaterThanOrEqual(3);
    expect(body.averageWpm).not.toBeNull();
    expect(body.improvement.direction).toBe("insufficient-data"); // all within one day
  });

  it("requires authentication", async () => {
    expect((await fetch(`${server.baseUrl}/api/v1/analytics/overview`)).status).toBe(401);
  });
});

describe("sharing a result card", () => {
  it("is private until shared, then public without private data", async () => {
    const issued = await issue({ mode: "words", wordCount: 10 });
    await submit(issued.attemptId, play(issued).events);
    const url = `${server.baseUrl}/api/v1/share/results/${issued.attemptId}`;
    expect((await fetch(url)).status).toBe(404);

    expect((await browser.post(`/tests/${issued.attemptId}/share`)).status).toBe(200);
    const card = await (await fetch(url)).json();
    const parsed = data(publicResultCardSchema).parse(card).data;
    expect(parsed.typist.username).toBe(`flow_${run}`);
    const text = JSON.stringify(card);
    expect(text).not.toContain(email);
    expect(text).not.toContain("events");

    expect((await browser.request("DELETE", `/tests/${issued.attemptId}/share`)).status).toBe(204);
    expect((await fetch(url)).status).toBe(404);
  });

  it("cannot be shared by someone else", async () => {
    const issued = await issue({ mode: "words", wordCount: 10 });
    await submit(issued.attemptId, play(issued).events);
    const stranger = await new TestClient(server.baseUrl).prime();
    await stranger.post("/auth/register", {
      email: `other_${run}@example.test`,
      username: `other_${run}`,
      password: "correct horse battery",
    });
    expect((await stranger.post(`/tests/${issued.attemptId}/share`)).status).toBe(404);
    await prisma.user.deleteMany({ where: { email: `other_${run}@example.test` } });
  });
});

// Last: the saved junk run would change the counts the analytics tests above expect.
describe("junk runs", () => {
  it("saves an all-wrong run without a record, XP or badges", async () => {
    // A setup no other test uses: this would otherwise be its first, and so best, result.
    const junk = await issue({ mode: "words", wordCount: 50 });
    const built = buildTest(junk.setup, junk.seed);
    const engine = new TypingEngine(built.engine);
    let at = 1000;
    let index = 0;
    while (engine.status !== "finished") {
      const snapshot = engine.snapshot(at);
      const word = snapshot.words[snapshot.cursor.word];
      if (!word) break;
      const next = word.chars[snapshot.cursor.char]?.char;
      // Every letter wrong; the spaces between the words right.
      engine.insert(next === undefined ? word.separator : next === "#" ? "%" : "#", at);
      at += 120 + (index % 7) * 9; // human-like uneven rhythm
      index++;
    }
    const response = await submit(junk.attemptId, [...engine.events]);
    expect(response.status).toBe(200);
    const body = data(submittedTestSchema).parse(await response.json()).data;
    expect(body.result.wpm).toBe(0);
    expect(body.integrity).toEqual({ status: "VERIFIED", flags: [] });
    expect(body.personalBest).toMatchObject({ comparable: true, isNew: false, previous: null });
    expect(body.achievements).toEqual([]);
    expect(body.progression).toBeNull();
  });
});
