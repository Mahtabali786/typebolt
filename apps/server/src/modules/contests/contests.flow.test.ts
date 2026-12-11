import { randomUUID } from "node:crypto";

import {
  buildTest,
  contestDetailSchema,
  contestSessionSchema,
  contestStatsSchema,
  contestSummarySchema,
  dailyContestCode,
  weeklyContestCode,
  submittedTestSchema,
  TypingEngine,
  type ContestSession,
  type EngineEvent,
  type TestSetup,
} from "@typinglab/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { createApp } from "../../app.js";
import { prisma } from "../../services/database.js";
import { TestClient } from "../../test/client.js";
import { startTestServer, type TestServer } from "../../test/http.js";
import { getContest, startContest } from "./contests.service.js";

let server: TestServer;
const run = randomUUID().slice(0, 8);
interface Player {
  name: string;
  client: TestClient;
  id: string;
}
const players: Player[] = [];
let ann: Player;
let bob: Player;
const codes: string[] = [];

const data = <T extends z.ZodType>(schema: T) => z.object({ data: schema });

/** Types a one-minute test: ~`step` ms a key for `seconds`, then lets the clock run out. */
function play(setup: TestSetup, seed: number, step: number, seconds = 20): EngineEvent[] {
  const built = buildTest(setup, seed);
  const engine = new TypingEngine(built.engine);
  let at = 1000;
  let index = 0;
  while (engine.status !== "finished" && at < 1000 + seconds * 1000) {
    const snapshot = engine.snapshot(at);
    const word = snapshot.words[snapshot.cursor.word];
    if (!word) break;
    engine.insert(word.chars[snapshot.cursor.char]?.char ?? word.separator, at);
    at += step + (index++ % 5) * 7;
  }
  engine.tick(1000 + setup.seconds * 1000 + 50);
  return [...engine.events];
}

async function register(name: string) {
  const client = await new TestClient(server.baseUrl).prime();
  const email = `contest_${name}_${run}@example.test`;
  const response = await client.post("/auth/register", {
    email,
    username: `ct_${name}_${run}`,
    password: "correct horse battery",
  });
  expect(response.status).toBe(201);
  const id = (await prisma.user.findUniqueOrThrow({ where: { email }, select: { id: true } })).id;
  const player = { name, client, id };
  players.push(player);
  return player;
}

async function submit(client: TestClient, session: ContestSession, step: number) {
  // Backdated so the typed minute fits between issue and submission.
  await prisma.typingAttempt.update({
    where: { id: session.attemptId },
    data: { startedAt: new Date(Date.now() - 5 * 60_000) },
  });
  const response = await client.post(`/tests/${session.attemptId}/submit`, {
    events: play(session.setup, session.seed, step),
    flags: [],
  });
  expect(response.status).toBe(200);
  return data(submittedTestSchema).parse(await response.json()).data;
}

beforeAll(async () => {
  server = await startTestServer(createApp());
  ann = await register("ann");
  bob = await register("bob");
});

afterAll(async () => {
  await prisma.contest.deleteMany({ where: { code: { in: codes } } });
  await prisma.user.deleteMany({ where: { id: { in: players.map((player) => player.id) } } });
  await server.close();
});

describe("typing competitions", () => {
  let code: string;

  it("creates a public competition that runs for a day", async () => {
    const response = await ann.client.post("/contests", { language: "en", name: `Flow ${run}` });
    expect(response.status).toBe(201);
    const created = data(contestSummarySchema).parse(await response.json()).data;
    codes.push(created.code);
    code = created.code;
    expect(created.code).toMatch(/^[a-z0-9]{8}$/);
    expect(created.visibility).toBe("PUBLIC");
    const hours = (Date.parse(created.endsAt) - Date.parse(created.startsAt)) / 3_600_000;
    expect(hours).toBe(24);
    expect(created.participants).toBe(0);
  });

  it("opens one daily race per language and day, the same for everyone", async () => {
    const first = await ann.client.get("/contests/daily?language=is");
    expect(first.status).toBe(200);
    const daily = data(contestSummarySchema).parse(await first.json()).data;
    codes.push(daily.code);
    expect(daily.daily).toBe(true);
    expect(daily.host).toBeNull();
    expect(daily.code).toBe(dailyContestCode("is", new Date()));
    // From midnight to midnight, UTC.
    expect(Date.parse(daily.startsAt) % 86_400_000).toBe(0);
    expect(Date.parse(daily.endsAt) - Date.parse(daily.startsAt)).toBe(86_400_000);

    // Someone else, at the same time: the same race, not a second one.
    const [again, other] = await Promise.all([
      bob.client.get("/contests/daily?language=is"),
      bob.client.get("/contests/daily?language=is"),
    ]);
    for (const response of [again, other]) {
      expect(data(contestSummarySchema).parse(await response.json()).data.code).toBe(daily.code);
    }
    expect(await prisma.contest.count({ where: { code: daily.code } })).toBe(1);
    // A player-made competition is never "daily".
    const made = data(contestSummarySchema).parse(
      await (await ann.client.get(`/contests/${code}`)).json(),
    ).data;
    expect(made.daily).toBe(false);
  });

  it("opens one weekly cup per language, Monday to Monday", async () => {
    const response = await ann.client.get("/contests/weekly?language=is");
    expect(response.status).toBe(200);
    const cup = data(contestSummarySchema).parse(await response.json()).data;
    codes.push(cup.code);
    expect(cup).toMatchObject({ weekly: true, daily: false, host: null });
    expect(cup.code).toBe(weeklyContestCode("is", new Date()));
    expect(new Date(cup.startsAt).getUTCDay()).toBe(1);
    expect(Date.parse(cup.startsAt) % 86_400_000).toBe(0);
    expect(Date.parse(cup.endsAt) - Date.parse(cup.startsAt)).toBe(7 * 86_400_000);
    const again = data(contestSummarySchema).parse(
      await (await bob.client.get("/contests/weekly?language=is")).json(),
    ).data;
    expect(again.code).toBe(cup.code);
  });

  it("refuses a public competition longer than a day, and guests", async () => {
    const long = await ann.client.post("/contests", { language: "en", durationHours: 72 });
    expect(long.status).toBe(422);
    const guest = await (
      await new TestClient(server.baseUrl).prime()
    ).post("/contests", {
      language: "en",
    });
    expect(guest.status).toBe(401);
  });

  it("issues the same text on every try", async () => {
    const first = await startContest(ann.id, code);
    const again = await startContest(bob.id, code);
    expect(first.seed).toBe(again.seed);
    expect(first.setup).toEqual(again.setup);
    expect(first.setup).toMatchObject({ mode: "time", seconds: 60, language: "en" });
    const over = await ann.client.post(`/contests/${code}/start`, {});
    expect(over.status).toBe(201);
    contestSessionSchema.parse(((await over.json()) as { data: unknown }).data);
  });

  it("keeps each player's best result and ranks the fastest first", async () => {
    const slow = await submit(ann.client, await startContest(ann.id, code), 400);
    expect(slow.integrity.status).toBe("VERIFIED");
    expect(slow.contest).toMatchObject({ code, counted: true, improved: true, rank: 1 });

    const fast = await submit(bob.client, await startContest(bob.id, code), 150);
    expect(fast.contest).toMatchObject({ counted: true, improved: true, rank: 1 });

    // Ann tries again, slower still: her best stays, the try is counted.
    const slower = await submit(ann.client, await startContest(ann.id, code), 600);
    expect(slower.contest).toMatchObject({ counted: true, improved: false, rank: 2 });

    const detail = await getContest(code, ann.id);
    expect(detail.participants).toBe(2);
    expect(detail.finished).toBe(3);
    expect(detail.standings.map((row) => row.player.username)).toEqual([
      `ct_bob_${run}`,
      `ct_ann_${run}`,
    ]);
    expect(detail.standings[1]).toMatchObject({ rank: 2, attempts: 2, wpm: slow.result.wpm });
    expect(detail.you?.rank).toBe(2);
    expect(detail.isHost).toBe(true);
    expect(detail.leader?.username).toBe(`ct_bob_${run}`);
    expect(detail.ended).toBe(false);
  });

  it("lists running public competitions with their leader, and the day's stats", async () => {
    const list = await ann.client.get("/contests?language=en&pageSize=100&sort=-participants");
    expect(list.status).toBe(200);
    const page = z.object({ data: z.array(contestSummarySchema) }).parse(await list.json()).data;
    const ours = page.find((row) => row.code === code);
    expect(ours?.leader?.username).toBe(`ct_bob_${run}`);

    const stats = await ann.client.get("/contests/stats");
    const parsed = data(contestStatsSchema).parse(await stats.json()).data;
    expect(parsed.created).toBeGreaterThanOrEqual(1);
    expect(parsed.finished).toBeGreaterThanOrEqual(3);
  });

  it("hides private competitions from the list but opens them by link", async () => {
    const response = await bob.client.post("/contests", {
      language: "en",
      visibility: "PRIVATE",
      durationHours: 168,
    });
    expect(response.status).toBe(201);
    const created = data(contestSummarySchema).parse(await response.json()).data;
    codes.push(created.code);
    const list = await bob.client.get("/contests?pageSize=100");
    const rows = z.object({ data: z.array(contestSummarySchema) }).parse(await list.json()).data;
    expect(rows.some((row) => row.code === created.code)).toBe(false);
    const opened = await bob.client.get(`/contests/${created.code}`);
    expect(opened.status).toBe(200);
    expect(data(contestDetailSchema).parse(await opened.json()).data.durationHours).toBe(168);
  });

  it("stops issuing tests once it has ended and names the winner", async () => {
    const after = new Date(Date.now() + 25 * 3_600_000);
    await expect(startContest(ann.id, code, after)).rejects.toMatchObject({ code: "CONFLICT" });
    const detail = await getContest(code, undefined, after);
    expect(detail.ended).toBe(true);
    expect(detail.leader?.username).toBe(`ct_bob_${run}`);
    expect(detail.you).toBeNull();
    const missing = await ann.client.get("/contests/zzzzzzzz");
    expect(missing.status).toBe(404);
  });
});
