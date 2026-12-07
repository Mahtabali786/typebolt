/**
 * Multiplayer load and fault harness (docs/LOAD_TESTING.md).
 *
 *   npm run load:race -w @typinglab/server            # every scenario
 *   npm run load:race -w @typinglab/server -- 50 restart   # only scenarios whose name matches
 *
 * Stop the dev server first (or point it at another database): see refuseSharedDatabase.
 *
 * Starts its own API process (port 4300, NODE_ENV=test so per-IP limits don't throttle a
 * single machine's clients, Redis enabled), creates `ld_…@example.test` accounts, runs real
 * races over Socket.IO and HTTP with real timings, measures, verifies every stored result,
 * and deletes everything it created. Needs PostgreSQL (apps/server/.env) and Redis.
 */
import { spawn, type ChildProcess } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

import type { RoomState } from "@typinglab/shared";
import pg from "pg";
import { createClient } from "redis";

import { connected, HttpClient, ok, type LoadSocket } from "./client.js";
import {
  dbCounters,
  dbDelta,
  ProcessSampler,
  redisCounters,
  type DbCounters,
  type RedisCounters,
} from "./monitor.js";
import { Racer, type Faults, type RacerReport } from "./racer.js";

const PORT = 4300;
const BASE = `http://localhost:${String(PORT)}`;
const ORIGIN = "http://localhost:3300";
const REDIS_URL = process.env.LOAD_REDIS_URL ?? "redis://localhost:6379";
const RUN = randomUUID().slice(0, 6);
const SHARED_DB = process.argv.includes("--shared-db");
const filters = process.argv.slice(2).filter((arg) => arg !== "--shared-db");

const out = (line = "") => process.stdout.write(`${line}\n`);
const sleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

process.loadEnvFile(".env");
const db = new pg.Client({
  connectionString: process.env.DATABASE_URL,
  options: "-c TimeZone=UTC",
});
const redis = createClient({ url: REDIS_URL });
const sampler = new ProcessSampler();

// --- The server under test -----------------------------------------------------------------

let server: ChildProcess | null = null;

async function startServer(): Promise<void> {
  server = spawn(process.execPath, ["--import", "tsx", "src/server.ts"], {
    env: {
      ...process.env,
      NODE_ENV: "test",
      PORT: String(PORT),
      CORS_ORIGINS: ORIGIN,
      APP_URL: ORIGIN,
      RATE_LIMIT_MAX: "1000000",
      REDIS_URL,
    },
    stdio: ["ignore", "ignore", "inherit"],
  });
  for (let tries = 0; tries < 120; tries++) {
    try {
      if ((await fetch(`${BASE}/api/v1/health/ready`)).ok) {
        if (server.pid) sampler.start(server.pid);
        return;
      }
    } catch {
      // not up yet
    }
    await sleep(250);
  }
  throw new Error("server did not start");
}

/** Hard stop (TerminateProcess / SIGKILL): what a crash or a killed container does. */
function killServer(): void {
  sampler.stop();
  server?.kill("SIGKILL");
  server = null;
}

/**
 * Every API process cancels all open races in the database when it starts (one instance by
 * design, docs/DEPLOYMENT.md §7). A dev server on the same database that restarts (its file
 * watcher, say) would cancel the harness's live races mid-run, so don't run beside one.
 */
async function refuseSharedDatabase(): Promise<void> {
  if (SHARED_DB) return;
  const port = process.env.PORT ?? "4000";
  const running = await fetch(`http://localhost:${port}/api/v1/health/live`)
    .then((response) => response.ok)
    .catch(() => false);
  if (running) {
    throw new Error(
      `An API is running on port ${port} against the same database. Stop it first: its ` +
        "start-up clean-up cancels every open race, including this harness's. " +
        "(Pass --shared-db to run anyway.)",
    );
  }
}

// --- Players ---------------------------------------------------------------------------------

interface Player {
  username: string;
  http: HttpClient;
  socket: LoadSocket;
}

const players: Player[] = [];

async function register(index: number): Promise<Player> {
  const username = `ld_${RUN}_${String(index)}`;
  const http = new HttpClient(BASE, ORIGIN);
  await http.request("GET", "/auth/session");
  const response = await http.request("POST", "/auth/register", {
    email: `${username}@example.test`,
    username,
    password: `${randomBytes(12).toString("base64url")}-Aa1`,
  });
  if (response.status !== 201) throw new Error(`register ${username}: ${String(response.status)}`);
  const socket = http.socket();
  await connected(socket);
  return { username, http, socket };
}

async function ensurePlayers(count: number): Promise<Player[]> {
  while (players.length < count) {
    const batch = Math.min(10, count - players.length);
    const start = players.length;
    players.push(
      ...(await Promise.all(Array.from({ length: batch }, (_, i) => register(start + i)))),
    );
  }
  return players.slice(0, count);
}

/** Reconnects every player's socket (after a server restart, with a fresh access cookie). */
async function reconnectAll(): Promise<void> {
  await Promise.all(
    players.map(async (player) => {
      player.socket.disconnect();
      await player.http.request("POST", "/auth/refresh");
      player.socket = player.http.socket();
      await connected(player.socket);
    }),
  );
}

// --- Races -----------------------------------------------------------------------------------

interface RaceRun {
  room: RoomState;
  final: RoomState;
  reports: RacerReport[];
}

async function runRace(
  group: Player[],
  faultsFor: (index: number) => Faults = () => ({}),
  beforeStart?: (code: string) => Promise<void>,
): Promise<RaceRun> {
  const [host, ...guests] = group;
  if (!host) throw new Error("empty group");
  const room = ok(
    await host.socket.emitWithAck("room:create", {
      maxPlayers: group.length,
      settings: { wordCount: 10, timeLimitSeconds: 30 },
    }),
  );
  await Promise.all(
    guests.map(async (guest) =>
      ok(await guest.socket.emitWithAck("room:join", { code: room.code })),
    ),
  );
  await beforeStart?.(room.code);
  const racers = group.map((player) => new Racer(player.http, player.username, player.socket));
  const faults = group.map((_, index) => faultsFor(index));
  // A player who quits leaves the room, so only those who stay see it finish.
  const finals = racers
    .filter((_, index) => faults[index]?.quitAt === undefined)
    .map((racer) => racer.result(room.code));
  await Promise.all(
    group.map(async (player) => ok(await player.socket.emitWithAck("room:ready", { ready: true }))),
  );
  ok(await host.socket.emitWithAck("room:start", {}));
  await Promise.all(
    racers.map(async (racer, index) => {
      const own = faults[index] ?? {};
      await racer.race(own);
      if (own.quitAt !== undefined) ok(await racer.socket.emitWithAck("room:leave", {}));
    }),
  );
  const [final] = await Promise.all(finals);
  racers.forEach((racer) => {
    racer.dispose();
  });
  if (!final) throw new Error("no final state");
  // Free the players for the next scenario.
  await Promise.all(group.map((player) => player.socket.emitWithAck("room:leave", {})));
  return { room, final, reports: racers.map((racer) => racer.report) };
}

/** Checks the stored race against what the players saw; returns problems found. */
async function verify(run: RaceRun, expectFinished: number): Promise<string[]> {
  const problems: string[] = [];
  const { rows: competition } = await db.query<{ status: string }>(
    "SELECT status FROM competitions WHERE id = $1",
    [run.room.competitionId],
  );
  if (competition[0]?.status !== "COMPLETED") {
    problems.push(
      `competition ${run.room.code} is ${String(competition[0]?.status)} (room: ${run.final.state}, ${String(run.final.reason)})`,
    );
  }
  const { rows } = await db.query<{
    username: string;
    place: number | null;
    status: string;
    attempt_status: string | null;
    integrity: string | null;
    wpm: number | null;
    accuracy: number | null;
  }>(
    `SELECT u.username, r.place, r.status, a.status AS attempt_status,
            a.integrity_status AS integrity, t.wpm, t.accuracy
       FROM competition_results r
       JOIN competition_participants p ON p.id = r.participant_id
       JOIN users u ON u.id = p.user_id
       LEFT JOIN typing_attempts a ON a.id = r.attempt_id
       LEFT JOIN typing_results t ON t.attempt_id = a.id
      WHERE p.competition_id = $1`,
    [run.room.competitionId],
  );
  const finished = rows.filter((row) => row.status === "FINISHED");
  if (finished.length !== expectFinished) {
    problems.push(
      `${run.room.code}: ${String(finished.length)} finished, expected ${String(expectFinished)}`,
    );
  }
  if (rows.length !== run.final.players.length) {
    problems.push(
      `${run.room.code}: ${String(rows.length)} stored results for ${String(run.final.players.length)} players`,
    );
  }
  // Standard competition ranking: a shared place only for identical scores ("1, 1, 3").
  const ranked = rows
    .filter((row) => row.place !== null)
    .sort((a, b) => (a.place ?? 0) - (b.place ?? 0));
  ranked.forEach((row, index) => {
    const previous = ranked[index - 1];
    const shared = previous?.place === row.place;
    if (shared && (previous.wpm !== row.wpm || previous.accuracy !== row.accuracy)) {
      problems.push(`${run.room.code}: place ${String(row.place)} shared by different scores`);
    }
    if (!shared && row.place !== index + 1) {
      problems.push(
        `${run.room.code}: place ${String(row.place)} at position ${String(index + 1)}`,
      );
    }
    if (previous && !shared && (previous.wpm ?? 0) < (row.wpm ?? 0)) {
      problems.push(`${run.room.code}: a slower result ranked above a faster one`);
    }
  });
  for (const row of finished) {
    if (row.attempt_status !== "COMPLETED")
      problems.push(`${row.username}: attempt ${String(row.attempt_status)}`);
    if (row.integrity !== "VERIFIED")
      problems.push(`${row.username}: result ${String(row.integrity)}`);
    const seen = run.final.players.find((player) => player.username === row.username)?.place;
    if (seen !== row.place)
      problems.push(`${row.username}: saw place ${String(seen)}, stored ${String(row.place)}`);
  }
  return problems;
}

// --- Measurement -----------------------------------------------------------------------------

interface ScenarioResult {
  name: string;
  players: number;
  rooms: number;
  seconds: number;
  rtt: { p50: number; p95: number; max: number; count: number };
  standingsLag: { p50: number; p95: number; max: number };
  submit: { p50: number; p95: number; max: number };
  rejections: number;
  unexpectedDisconnects: number;
  reconnects: number;
  cpu: ReturnType<ProcessSampler["window"]>;
  db: DbCounters;
  redis: { commands: number; usedMemoryMb: number; rateLimitKeys: number };
  problems: string[];
  notes: string[];
}

const results: ScenarioResult[] = [];

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return Math.round(
    sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] ?? 0,
  );
}

async function scenario(
  name: string,
  shape: { players: number; rooms: number },
  body: () => Promise<{ reports: RacerReport[]; problems: string[]; notes?: string[] }>,
): Promise<void> {
  if (filters.length > 0 && !filters.some((filter) => name.includes(filter))) return;
  await ensurePlayers(shape.players);
  out(`\n▶ ${name}`);
  const db0 = await dbCounters(db);
  const redis0: RedisCounters = await redisCounters(redis);
  const t0 = Date.now();
  let outcome: { reports: RacerReport[]; problems: string[]; notes?: string[] };
  try {
    outcome = await body();
  } catch (error) {
    outcome = {
      reports: [],
      // The message and where it was thrown (which event or step failed).
      problems: [
        `scenario failed: ${error instanceof Error ? (error.stack ?? error.message).split(/\r?\n/).slice(0, 4).join(" | ") : String(error)}`,
      ],
    };
  }
  const t1 = Date.now();
  await sleep(1500); // let statistics and the last samples land
  const redis1 = await redisCounters(redis);
  const reports = outcome.reports;
  const rtts = reports.flatMap((report) => report.progressRtt);
  const lags = reports.flatMap((report) => report.standingsLag);
  const submits = reports.flatMap((report) => report.submitMs);
  const result: ScenarioResult = {
    name,
    ...shape,
    seconds: Math.round((t1 - t0) / 100) / 10,
    rtt: {
      p50: percentile(rtts, 50),
      p95: percentile(rtts, 95),
      max: percentile(rtts, 100),
      count: rtts.length,
    },
    standingsLag: {
      p50: percentile(lags, 50),
      p95: percentile(lags, 95),
      max: percentile(lags, 100),
    },
    submit: {
      p50: percentile(submits, 50),
      p95: percentile(submits, 95),
      max: percentile(submits, 100),
    },
    rejections: reports.reduce((sum, report) => sum + report.rejections.length, 0),
    unexpectedDisconnects: reports.reduce((sum, report) => sum + report.unexpectedDisconnects, 0),
    reconnects: reports.reduce((sum, report) => sum + report.reconnects, 0),
    cpu: sampler.window(t0, t1 + 1000),
    db: dbDelta(db0, await dbCounters(db)),
    redis: {
      commands: redis1.commands - redis0.commands,
      usedMemoryMb: Math.round(redis1.usedMemoryMb * 10) / 10,
      rateLimitKeys: redis1.rateLimitKeys,
    },
    problems: outcome.problems,
    notes: outcome.notes ?? [],
  };
  for (const report of reports) {
    for (const rejection of report.rejections)
      result.problems.push(`${report.username}: ${rejection}`);
  }
  results.push(result);
  out(
    `  ${String(result.seconds)} s · progress ack p50 ${String(result.rtt.p50)} / p95 ${String(result.rtt.p95)} ms · ` +
      `standings lag p95 ${String(result.standingsLag.p95)} ms · submit p95 ${String(result.submit.p95)} / max ${String(result.submit.max)} ms · CPU ${result.cpu ? result.cpu.cpuPercent.toFixed(0) : "?"}% · ` +
      `RAM ${result.cpu ? result.cpu.peakWorkingSetMb.toFixed(0) : "?"} MB · DB rows +${String(result.db.inserted)}/~${String(result.db.updated)} in ${String(result.db.commits)} commits · Redis ${String(result.redis.commands)} commands, ${String(result.redis.rateLimitKeys)} keys`,
  );
  for (const note of result.notes) out(`  · ${note}`);
  for (const problem of result.problems) out(`  ✗ ${problem}`);
  if (result.problems.length === 0) out("  ✓ consistent");
}

/** Plain concurrent races: `rooms` rooms of `size` players. */
async function concurrentRaces(rooms: number, size: number) {
  const group = await ensurePlayers(rooms * size);
  const runs = await Promise.all(
    Array.from({ length: rooms }, (_, room) =>
      runRace(group.slice(room * size, (room + 1) * size)),
    ),
  );
  // One database connection: check the races one after another.
  const problems: string[] = [];
  for (const run of runs) problems.push(...(await verify(run, size)));
  for (const run of runs) {
    for (const report of run.reports) {
      if (report.submitStatuses.some((status) => status !== 200)) {
        problems.push(`${report.username}: submit ${report.submitStatuses.join(",")}`);
      }
    }
  }
  return { reports: runs.flatMap((run) => run.reports), problems };
}

async function liveRooms(admin: Player): Promise<number> {
  const response = await admin.http.request("GET", "/admin/competitions/live");
  const body = (await response.json()) as { data?: unknown[] };
  return body.data?.length ?? -1;
}

// --- Scenarios -------------------------------------------------------------------------------

async function main(): Promise<void> {
  await db.connect();
  await redis.connect();
  await refuseSharedDatabase();
  await startServer();
  out(`Load harness ${RUN}: server pid ${String(server?.pid)}, ${BASE}, Redis ${REDIS_URL}`);

  await scenario("2 players, 1 room", { players: 2, rooms: 1 }, () => concurrentRaces(1, 2));
  await scenario("10 players, 1 room", { players: 10, rooms: 1 }, () => concurrentRaces(1, 10));
  await scenario("50 players, 5 rooms", { players: 50, rooms: 5 }, () => concurrentRaces(5, 10));
  await scenario("100 players, 10 rooms", { players: 100, rooms: 10 }, () =>
    concurrentRaces(10, 10),
  );
  await scenario("200 players, 20 rooms", { players: 200, rooms: 20 }, () =>
    concurrentRaces(20, 10),
  );

  await scenario("join and leave churn", { players: 20, rooms: 2 }, async () => {
    const group = await ensurePlayers(20);
    const [a, b] = group;
    if (!a || !b) throw new Error("players");
    const rooms = [
      ok(await a.socket.emitWithAck("room:create", { maxPlayers: 10 })),
      ok(await b.socket.emitWithAck("room:create", { maxPlayers: 10 })),
    ];
    const problems: string[] = [];
    // 18 players hop between the rooms 10 times each, concurrently, at about one hop a
    // second: the pace the per-socket room-event limit (2 a second) allows.
    await Promise.all(
      group.slice(2).map(async (player, index) => {
        for (let hop = 0; hop < 10; hop++) {
          const code = rooms[(index + hop) % 2]?.code ?? "";
          const joined = await player.socket.emitWithAck("room:join", { code });
          if (!joined.ok && joined.error.code !== "ROOM_FULL")
            problems.push(`join: ${joined.error.code}`);
          await sleep(500 + (index % 5) * 20);
          const left = await player.socket.emitWithAck("room:leave", {});
          if (!left.ok) problems.push(`leave: ${left.error.code}`);
          await sleep(500);
        }
      }),
    );
    const seated = await Promise.all(
      rooms.map(async (room) => {
        const response = await fetch(`${BASE}/api/v1/races/${room.code}`, {
          headers: { origin: ORIGIN },
        });
        const body = (await response.json()) as { data?: RoomState };
        return body.data?.players.length ?? -1;
      }),
    );
    await a.socket.emitWithAck("room:leave", {});
    await b.socket.emitWithAck("room:leave", {});
    return {
      reports: [],
      problems,
      notes: [
        `after the churn the rooms seat ${seated.join(" and ")} players (expected 1 and 1, the hosts)`,
      ],
    };
  });

  await scenario("disconnects during the countdown", { players: 4, rooms: 1 }, async () => {
    const run = await runRace(await ensurePlayers(4), (i) =>
      i % 2 === 0 ? { dropInCountdown: true, dropForMs: 2000 } : {},
    );
    return { reports: run.reports, problems: await verify(run, 4) };
  });

  await scenario("disconnects during the race", { players: 4, rooms: 1 }, async () => {
    const run = await runRace(await ensurePlayers(4), (i) =>
      i % 2 === 0 ? { dropAfterMs: 2000, dropForMs: 3000 } : {},
    );
    return { reports: run.reports, problems: await verify(run, 4) };
  });

  await scenario(
    "delayed, out-of-order and repeated batches",
    { players: 4, rooms: 1 },
    async () => {
      const run = await runRace(await ensurePlayers(4), () => ({ outOfOrder: true }));
      return { reports: run.reports, problems: await verify(run, 4) };
    },
  );

  await scenario("duplicate completion submissions", { players: 3, rooms: 1 }, async () => {
    const run = await runRace(await ensurePlayers(3), () => ({ submitCopies: 4 }));
    const problems = await verify(run, 3);
    for (const report of run.reports) {
      const okCount = report.submitStatuses.filter((status) => status === 200).length;
      const conflicts = report.submitStatuses.filter((status) => status === 409).length;
      if (okCount !== 1 || conflicts !== 3) {
        problems.push(
          `${report.username}: submissions answered ${report.submitStatuses.join(",")}`,
        );
      }
    }
    return {
      reports: run.reports,
      problems,
      notes: ["4 identical submissions per player, sent at once"],
    };
  });

  await scenario("a player quits mid-race", { players: 4, rooms: 1 }, async () => {
    const run = await runRace(await ensurePlayers(4), (i) => (i === 3 ? { quitAt: 0.5 } : {}));
    return { reports: run.reports, problems: await verify(run, 3) };
  });

  await scenario("matchmaking with cancellations", { players: 8, rooms: 2 }, async () => {
    const group = await ensurePlayers(8);
    const matched = new Map<string, string>();
    const listeners = group.map((player) => {
      const listener = ({ code }: { code: string }) => {
        matched.set(player.username, code);
      };
      player.socket.on("queue:matched", listener);
      return () => player.socket.off("queue:matched", listener);
    });
    await Promise.all(
      group.map(async (player) => ok(await player.socket.emitWithAck("queue:join", {}))),
    );
    const cancelled = group.slice(5);
    await Promise.all(
      cancelled.map(async (player) => ok(await player.socket.emitWithAck("queue:leave", {}))),
    );
    await sleep(8000);
    listeners.forEach((off) => {
      off();
    });
    // A player may be matched before their cancel arrives (the cancel is then a no-op);
    // what must never happen is a search that ends twice: cancelled and also matched.
    const { rows: twice } = await db.query<{ username: string }>(
      `SELECT u.username FROM matchmaking_records m JOIN users u ON u.id = m.user_id
        WHERE u.username = ANY($1)
        GROUP BY u.username
       HAVING count(*) FILTER (WHERE m.outcome = 'MATCHED') > 0
          AND count(*) FILTER (WHERE m.outcome = 'CANCELLED') > 0`,
      [cancelled.map((player) => player.username)],
    );
    const problems = twice.map((row) => `${row.username} was both cancelled and matched`);
    const early = cancelled.filter((player) => matched.has(player.username)).length;
    for (const player of group) {
      await player.socket.emitWithAck("queue:leave", {});
      await player.socket.emitWithAck("room:leave", {});
    }
    const { rows } = await db.query<{ outcome: string; count: string }>(
      `SELECT m.outcome, count(*) FROM matchmaking_records m JOIN users u ON u.id = m.user_id
        WHERE u.username = ANY($1) GROUP BY m.outcome`,
      [group.map((player) => player.username)],
    );
    return {
      reports: [],
      problems,
      notes: [
        `${String(matched.size - early)} of 5 remaining players matched into ${String(new Set(matched.values()).size)} room(s)`,
        `queue records: ${rows.map((row) => `${row.outcome} ${row.count}`).join(", ")}`,
        `${String(early)} of 3 cancelling players were matched before their cancel arrived`,
      ],
    };
  });

  await scenario("server restart during active races", { players: 12, rooms: 3 }, async () => {
    const group = await ensurePlayers(12);
    const problems: string[] = [];
    const rooms: RoomState[] = [];
    const racers: Racer[] = [];
    for (let index = 0; index < 3; index++) {
      const slice = group.slice(index * 4, index * 4 + 4);
      const [host, ...guests] = slice;
      if (!host) throw new Error("host");
      const room = ok(
        await host.socket.emitWithAck("room:create", {
          maxPlayers: 4,
          settings: { wordCount: 10, timeLimitSeconds: 30 },
        }),
      );
      rooms.push(room);
      for (const guest of guests)
        ok(await guest.socket.emitWithAck("room:join", { code: room.code }));
      for (const player of slice) {
        racers.push(new Racer(player.http, player.username, player.socket));
        ok(await player.socket.emitWithAck("room:ready", { ready: true }));
      }
      ok(await host.socket.emitWithAck("room:start", {}));
    }
    const assignments = await Promise.all(racers.map((racer) => racer.waitForAssignment()));
    const typing = racers.map((racer) => racer.race().catch((error: unknown) => String(error)));
    await sleep(assignments[0] ? assignments[0].startsAt - Date.now() + 2500 : 7500);
    killServer();
    const outcomes = await Promise.all(typing);
    await startServer();
    racers.forEach((racer) => {
      racer.dispose();
    });
    await reconnectAll();

    const { rows } = await db.query<{ status: string; results: string }>(
      `SELECT c.status, (SELECT count(*) FROM competition_results r
                           JOIN competition_participants p ON p.id = r.participant_id
                          WHERE p.competition_id = c.id) AS results
         FROM competitions c WHERE c.id = ANY($1)`,
      [rooms.map((room) => room.competitionId)],
    );
    for (const row of rows) {
      if (row.status !== "CANCELLED") problems.push(`after restart a race is ${row.status}`);
      if (row.results !== "0") problems.push(`a cancelled race has ${row.results} results`);
    }
    // Late submissions of the interrupted attempts: saved as plain tests, never ranked.
    const late = await Promise.all(
      assignments.slice(0, 3).map(async (assignment, index) => {
        const player = group[index];
        if (!player) return 0;
        const response = await player.http.request(
          "POST",
          `/tests/${assignment.attemptId}/submit`,
          { events: [], flags: [] },
        );
        return response.status;
      }),
    );
    const rejoin = await (group[0]?.socket.emitWithAck("room:join", {
      code: rooms[0]?.code ?? "",
    }) ?? Promise.resolve(null));
    return {
      reports: racers.map((racer) => racer.report),
      problems,
      notes: [
        `killed mid-race; ${String(outcomes.filter((outcome) => typeof outcome === "string").length)} of 12 racers saw their stream fail`,
        `on restart the 3 races were closed as ${[...new Set(rows.map((row) => row.status))].join(", ")} with ${rows.map((row) => row.results).join("/")} results`,
        `rejoining an old room: ${rejoin && !rejoin.ok ? rejoin.error.code : "joined?"}; late empty submissions answered ${late.join(", ")}`,
      ],
    };
  });

  // Rooms close, then leave memory after their retention (5 minutes); nothing stays live.
  const [admin] = players;
  if (admin) {
    await db.query("UPDATE users SET role = 'ADMIN' WHERE username = $1", [admin.username]);
    out(
      `\nLive (unfinished) rooms on the server after every scenario: ${String(await liveRooms(admin))}`,
    );
  }
}

async function cleanup(): Promise<void> {
  // Every load run's accounts, so a run that was killed doesn't leave its accounts behind.
  const pattern = String.raw`ld\_%@example.test`;
  await db.query(
    `DELETE FROM competitions c
      WHERE c.host_id IN (SELECT id FROM users WHERE email LIKE $1)
         OR EXISTS (SELECT 1 FROM competition_participants p JOIN users u ON u.id = p.user_id
                     WHERE p.competition_id = c.id AND u.email LIKE $1)`,
    [pattern],
  );
  const deleted = await db.query("DELETE FROM users WHERE email LIKE $1", [pattern]);
  for await (const keys of redis.scanIterator({ MATCH: "tl:rl:*", COUNT: 1000 })) {
    if (keys.length > 0) await redis.del(keys);
  }
  out(`Cleanup: removed ${String(deleted.rowCount ?? 0)} load-test accounts and their races.`);
}

try {
  await main();
} finally {
  for (const player of players) player.socket.disconnect();
  killServer();
  const file = join(import.meta.dirname, "..", "..", "load-results.json");
  writeFileSync(file, JSON.stringify({ run: RUN, at: new Date().toISOString(), results }, null, 2));
  out(`Results: ${file}`);
  await cleanup().catch((error: unknown) => {
    out(`cleanup failed: ${String(error)}`);
  });
  await db.end();
  await redis.close();
}
