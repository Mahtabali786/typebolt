import { randomUUID } from "node:crypto";

import {
  analyticsOverviewSchema,
  buildTest,
  coachReportSchema,
  DEFAULT_TEST_SETUP,
  issuedTestSchema,
  keyReportSchema,
  performanceProfileSchema,
  practiceProgressSchema,
  practiceSessionSchema,
  submittedTestSchema,
  TypingEngine,
  type CoachSummary,
  type EngineEvent,
  type PracticeSession,
  type TestSetup,
} from "@typinglab/shared";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { createApp } from "../../app.js";
import { prisma } from "../../services/database.js";
import { TestClient } from "../../test/client.js";
import { startTestServer, type TestServer } from "../../test/http.js";
import { CoachProviderError, type CoachProvider } from "../coach/coach.provider.js";
import { setCoachProvider } from "../coach/coach.service.js";

let server: TestServer;
let browser: TestClient;
const run = randomUUID().slice(0, 8);
const email = `practice_${run}@example.test`;
const username = `practice_${run}`;

const data = <T extends z.ZodType>(schema: T) => z.object({ data: schema });

/** Types the text, mistyping every `typoEvery`-th character (0 = never). */
function play(setup: TestSetup, seed: number, { step = 110, typoEvery = 0 } = {}): EngineEvent[] {
  const built = buildTest(setup, seed);
  const engine = new TypingEngine(built.engine);
  let at = 1000;
  let index = 0;
  while (engine.status !== "finished") {
    const snapshot = engine.snapshot(at);
    const word = snapshot.words[snapshot.cursor.word];
    if (!word) break;
    const next = word.chars[snapshot.cursor.char]?.char ?? word.separator;
    const typo = typoEvery > 0 && index % typoEvery === typoEvery - 1 && next === "e";
    engine.insert(typo ? "r" : next, at);
    at += step + (index % 5) * 7;
    index++;
  }
  return [...engine.events];
}

/** Attempts are backdated so the simulated typing fits inside the time since issue. */
async function backdate(attemptId: string) {
  await prisma.typingAttempt.update({
    where: { id: attemptId },
    data: { startedAt: new Date(Date.now() - 10 * 60_000) },
  });
}

async function regularTest(options: { typoEvery?: number } = {}) {
  const setup = { ...DEFAULT_TEST_SETUP, mode: "words" as const, wordCount: 25 };
  const response = await browser.post("/tests", { setup });
  const issued = data(issuedTestSchema).parse(await response.json()).data;
  await backdate(issued.attemptId);
  const submitted = await browser.post(`/tests/${issued.attemptId}/submit`, {
    events: play(issued.setup, issued.seed, options),
    flags: [],
  });
  expect(submitted.status).toBe(200);
}

async function startDrill(mode: string): Promise<PracticeSession> {
  const response = await browser.post("/practice/sessions", { mode });
  expect(response.status).toBe(201);
  const session = data(practiceSessionSchema).parse(await response.json()).data;
  await backdate(session.attemptId);
  return session;
}

async function submitDrill(
  session: PracticeSession,
  options: { step?: number; typoEvery?: number } = {},
) {
  const response = await browser.post(`/tests/${session.attemptId}/submit`, {
    events: play(session.setup, session.seed, options),
    flags: [],
  });
  expect(response.status).toBe(200);
  return data(submittedTestSchema).parse(await response.json()).data;
}

beforeAll(async () => {
  server = await startTestServer(createApp());
  browser = await new TestClient(server.baseUrl).prime();
  expect(
    (await browser.post("/auth/register", { email, username, password: "correct horse battery" }))
      .status,
  ).toBe(201);
  // Some history with a habit of typing "r" for "e".
  for (let i = 0; i < 4; i++) await regularTest({ typoEvery: 3 });
});

afterAll(async () => {
  setCoachProvider(null);
  await prisma.user.deleteMany({ where: { email } });
  await server.close();
});

describe("practice", () => {
  it("reports each key from ordinary tests, and its drills beside them", async () => {
    const read = async () => {
      const response = await browser.get("/practice/keys");
      expect(response.status).toBe(200);
      return data(keyReportSchema).parse(await response.json()).data;
    };
    const before = await read();
    const e = before.keys.find((key) => key.key === "e");
    expect(before).toMatchObject({ language: "en", tests: 4 });
    expect(e?.current.errors).toBeGreaterThan(0);
    expect(e?.current.consistency).not.toBeNull();
    expect(e?.drills).toBeNull();

    const started = await browser.post("/practice/sessions", {
      mode: "single-key",
      keys: ["e"],
      minutes: 1,
    });
    expect(started.status).toBe(201);
    const session = data(practiceSessionSchema).parse(await started.json()).data;
    expect(session.drill).toMatchObject({ mode: "single-key", focusKeys: ["e"] });
    await backdate(session.attemptId);
    const done = await submitDrill(session);
    expect(done.integrity.status).toBe("VERIFIED");
    // Typed perfectly at about 90 wpm, but on repeated keys: no trophy for that.
    expect(done.achievements.map((item) => item.code)).not.toContain("CLEAN_SHEET");

    const after = await read();
    const drilled = after.keys.find((key) => key.key === "e");
    expect(drilled?.current).toEqual(e?.current); // a drill never changes the rating
    expect(drilled?.drills).toMatchObject({ sessions: 1, latest: { accuracy: 100 } });
    expect(after.recentDrills[0]).toMatchObject({ mode: "single-key", keys: ["e"], passed: true });

    const none = await browser.get("/practice/keys?language=ur");
    expect(data(keyReportSchema).parse(await none.json()).data).toMatchObject({
      tests: 0,
      keys: [],
      averageWpm: null,
    });
  });

  it("needs an account for the key report", async () => {
    const visitor = await new TestClient(server.baseUrl).prime();
    expect((await visitor.get("/practice/keys")).status).toBe(401);
  });

  it("profiles weaknesses from verified results", async () => {
    const response = await browser.get("/practice/profile");
    const profile = data(performanceProfileSchema).parse(await response.json()).data;
    expect(profile.tests).toBe(4);
    expect(profile.weakKeys).toContain("e");
    expect(profile.recommendedModes.length).toBeGreaterThan(0);
  });

  it("issues a server-generated drill that targets the weak keys", async () => {
    const session = await startDrill("weak-keys");
    expect(session.setup.mode).toBe("custom");
    expect(session.drill).toMatchObject({ mode: "weak-keys", level: 1 });
    expect(session.drill.focusKeys).toContain("e");
    expect(
      session.setup.customText.split(" ").filter((word) => word.includes("e")).length,
    ).toBeGreaterThan(10);
  });

  it("drills the keys a result asks for, and refuses anything but letters", async () => {
    const response = await browser.post("/practice/sessions", {
      mode: "weak-keys",
      keys: ["J", "k"],
    });
    expect(response.status).toBe(201);
    const session = data(practiceSessionSchema).parse(await response.json()).data;
    expect(session.drill.focusKeys).toEqual(["j", "k"]);
    expect(session.drill.description).toContain("J and K");
    const bad = await browser.post("/practice/sessions", { mode: "weak-keys", keys: ["<b>"] });
    expect(bad.status).toBe(422);
  });

  it("scores a drill against its targets and records the verdict", async () => {
    const session = await startDrill("accuracy");
    const passed = await submitDrill(session, { step: 120 });
    expect(passed.practice).toMatchObject({ mode: "accuracy", level: 1, passed: true });
    expect(passed.personalBest.comparable).toBe(false);

    const failing = await startDrill("accuracy");
    const failed = await submitDrill(failing, { step: 120, typoEvery: 2 });
    expect(failed.practice?.passed).toBe(false);
  });

  it("raises the level after two passes in a row", async () => {
    await submitDrill(await startDrill("speed"), { step: 40 });
    await submitDrill(await startDrill("speed"), { step: 40 });
    const third = await startDrill("speed");
    expect(third.drill.level).toBe(2);
  });

  it("ignores flagged drills for levels and progress", async () => {
    const pasted = await startDrill("numbers");
    const response = await browser.post(`/tests/${pasted.attemptId}/submit`, {
      events: play(pasted.setup, pasted.seed),
      flags: ["paste"],
    });
    const body = data(submittedTestSchema).parse(await response.json()).data;
    expect(body.integrity.status).toBe("FLAGGED");
    expect(body.practice?.passed).toBe(false);
    const progress = data(practiceProgressSchema).parse(
      await (await browser.get("/practice/progress")).json(),
    ).data;
    expect(progress.modes.find((mode) => mode.mode === "numbers")).toBeUndefined();
  });

  it("keeps drills out of the regular speed analytics", async () => {
    const response = await browser.get("/analytics/overview?range=7d");
    const overview = data(analyticsOverviewSchema).parse(await response.json()).data;
    expect(overview.current.tests).toBe(4);
  });

  it("reports progress per mode and compares tests before and after practice", async () => {
    await regularTest();
    const response = await browser.get("/practice/progress");
    const progress = data(practiceProgressSchema).parse(await response.json()).data;
    expect(progress.sessions).toBe(5);
    expect(progress.modes.find((mode) => mode.mode === "speed")).toMatchObject({
      sessions: 2,
      passed: 2,
      nextLevel: 2,
    });
    expect(progress.comparison).toMatchObject({ before: { tests: 4 }, after: { tests: 1 } });
    expect(progress.comparison?.keys.map((key) => key.key)).toContain("e");
  });

  it("gives the same daily drill all day", async () => {
    const first = await startDrill("daily");
    const second = await startDrill("daily");
    expect(second.setup.customText).toBe(first.setup.customText);
    expect(first.drill.basedOn).not.toBe("daily");
  });

  it("requires authentication", async () => {
    const stranger = await new TestClient(server.baseUrl).prime();
    expect((await stranger.post("/practice/sessions", { mode: "speed" })).status).toBe(401);
    expect((await stranger.get("/coach")).status).toBe(401);
  });
});

describe("coach", () => {
  const advice = {
    assessment: "You are doing well.",
    weaknesses: [{ title: "E key", detail: "You often type r for e." }],
    recommendations: ["Drill the e key."],
    plan: [{ day: 1, focus: "Weak keys", mode: "weak-keys" as const, minutes: 10 }],
    exercises: [
      { mode: "weak-keys" as const, title: "Weak keys", reason: "e is your weakest key." },
    ],
    encouragement: "Keep going!",
  };
  let received: CoachSummary[] = [];
  const fake = (generate?: () => Promise<never>): CoachProvider => ({
    id: "fake",
    model: "fake-1",
    generate: (summary) => {
      received.push(summary);
      return generate
        ? generate()
        : Promise.resolve({ advice, usage: { inputTokens: 10, outputTokens: 20 } });
    },
  });

  afterEach(() => {
    received = [];
    setCoachProvider(null);
  });

  const report = async (method: "get" | "post") => {
    const response =
      method === "get" ? await browser.get("/coach") : await browser.post("/coach/refresh");
    expect(response.status).toBe(200);
    return data(coachReportSchema).parse(await response.json()).data;
  };

  it("works without any AI provider", async () => {
    const rules = await report("get");
    expect(rules).toMatchObject({ source: "rules", notice: "ai-disabled", ai: { enabled: false } });
    expect(rules.advice.recommendations.length).toBeGreaterThan(0);
  });

  it("asks the AI coach on refresh, then reuses the advice while the data is unchanged", async () => {
    setCoachProvider(fake());
    expect((await report("get")).source).toBe("rules"); // reading never calls the provider
    expect(received).toHaveLength(0);

    const ai = await report("post");
    expect(ai).toMatchObject({ source: "ai", notice: null, advice });
    expect(received).toHaveLength(1);
    expect((await report("post")).notice).toBe("unchanged");
    expect(received).toHaveLength(1);
    expect((await report("get")).source).toBe("ai");
  });

  it("sends only aggregates: no identity, ids or words", async () => {
    setCoachProvider(fake());
    await regularTest({ typoEvery: 3 }); // new data, so the provider is asked again
    await report("post");
    const sent = JSON.stringify(received[0]);
    expect(sent).not.toContain(username);
    expect(sent).not.toContain(email);
    expect(sent).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-/);
    // The words the user mistyped never leave the server.
    const mistyped = await prisma.typingError.findMany({
      where: { attempt: { user: { email } } },
      select: { expectedWord: true },
    });
    for (const { expectedWord } of mistyped) {
      if (expectedWord.length > 2) expect(sent).not.toContain(`"${expectedWord}"`);
    }
  });

  it("falls back to the rules coach when the provider fails", async () => {
    setCoachProvider(fake(() => Promise.reject(new CoachProviderError("refused", "refusal"))));
    await regularTest();
    const fallback = await report("post");
    expect(fallback).toMatchObject({ source: "rules", notice: "ai-unavailable" });
  });

  it("enforces the daily AI allowance", async () => {
    setCoachProvider(fake());
    const user = await prisma.user.findUniqueOrThrow({ where: { email }, select: { id: true } });
    const latest = await prisma.coachReport.findFirstOrThrow({ where: { userId: user.id } });
    await prisma.coachReport.createMany({
      data: Array.from({ length: 3 }, () => ({
        userId: user.id,
        source: "AI" as const,
        provider: "fake",
        model: "fake-1",
        summaryHash: "older",
        summary: latest.summary ?? {},
        advice,
      })),
    });
    await regularTest();
    const limited = await report("post");
    expect(limited).toMatchObject({
      source: "rules",
      notice: "daily-limit",
      ai: { remainingToday: 0 },
    });
    expect(received).toHaveLength(0);
  });

  it("limits bursts of refresh requests", async () => {
    // Five refreshes above used this client's allowance for the minute.
    expect((await browser.post("/coach/refresh")).status).toBe(429);
  });
});
