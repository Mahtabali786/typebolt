import { randomUUID } from "node:crypto";

import {
  buildTest,
  SOCKET_PATH,
  TypingEngine,
  type Ack,
  type ClientToServerEvents,
  type EngineEvent,
  type RaceAssignment,
  type RoomState,
  type ServerToClientEvents,
} from "@typinglab/shared";
import { io as connect, type Socket } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { createApp } from "../../app.js";
import { env } from "../../config/env.js";
import { prisma } from "../../services/database.js";
import { createSocketServer, type SocketServer } from "../../sockets/index.js";
import { TestClient } from "../../test/client.js";
import { startTestServer, type TestServer } from "../../test/http.js";
import { raceRepository } from "./race.repository.js";

type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;
type ServerEvent = keyof ServerToClientEvents;
type Payload<E extends ServerEvent> = Parameters<ServerToClientEvents[E]>[0];

/**
 * End-to-end races over real sockets, a real HTTP server and the database. Timings are
 * shortened, and the server's clock can be moved forward (`advance`) so recorded
 * keystrokes that span seconds are plausible without the test waiting for them.
 */
vi.setConfig({ testTimeout: 20_000 });

let server: TestServer;
let sockets: SocketServer;
let skew = 0;
const advance = (ms: number) => {
  skew += ms;
};

const RACE_MS = 2500;
const GRACE_MS = 2500;
const run = randomUUID().slice(0, 8);
const NAMES = ["host", "bob", "eve", "ann", "joe", "kim"] as const;
type Name = (typeof NAMES)[number];
const usernames = NAMES.map((name) => `r${name}_${run}`);
const emails = usernames.map((name) => `${name}@example.test`);
const users = new Map<Name, { http: TestClient; socket: ClientSocket; username: string }>();
const opened: ClientSocket[] = [];

function user(name: Name) {
  const found = users.get(name);
  if (!found) throw new Error(`missing user ${name}`);
  return found;
}

/** A browser-like socket carrying the user's session cookies. */
function open(client?: TestClient, origin = env.CORS_ORIGINS[0] ?? ""): ClientSocket {
  const cookie = client
    ? [...client.jar].map(([name, value]) => `${name}=${value.value}`).join("; ")
    : undefined;
  const socket: ClientSocket = connect(server.baseUrl, {
    path: SOCKET_PATH,
    transports: ["websocket"],
    extraHeaders: { origin, ...(cookie && { cookie }) },
    reconnection: false,
  });
  opened.push(socket);
  return socket;
}

async function connected(socket: ClientSocket) {
  if (socket.connected) return;
  await new Promise<void>((resolve, reject) => {
    socket.once("connect", resolve);
    socket.once("connect_error", reject);
  });
}

/** Resolves with the next `event` that satisfies `match`. */
function next<E extends ServerEvent>(
  socket: ClientSocket,
  event: E,
  match: (payload: Payload<E>) => boolean = () => true,
  timeoutMs = 8000,
): Promise<Payload<E>> {
  const target = socket as unknown as {
    on: (e: string, l: (p: Payload<E>) => void) => void;
    off: (e: string, l: (p: Payload<E>) => void) => void;
  };
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      target.off(event, listener);
      reject(new Error(`Timed out waiting for ${event}`));
    }, timeoutMs);
    const listener = (payload: Payload<E>) => {
      if (!match(payload)) return;
      clearTimeout(timer);
      target.off(event, listener);
      resolve(payload);
    };
    target.on(event, listener);
  });
}

const stateIs = (state: RoomState["state"]) => (room: RoomState) => room.state === state;

function ok<T>(ack: Ack<T>): T {
  if (!ack.ok) throw new Error(`${ack.error.code}: ${ack.error.message}`);
  return ack.data;
}

/** Types the assigned text like a person (110–138 ms per key), optionally with typos. */
function play(assignment: RaceAssignment, typoEvery = 0): EngineEvent[] {
  const engine = new TypingEngine(buildTest(assignment.setup, assignment.seed).engine);
  let at = 1000;
  let index = 0;
  while (engine.status !== "finished") {
    const snapshot = engine.snapshot(at);
    const word = snapshot.words[snapshot.cursor.word];
    if (!word) break;
    const expected = word.chars[snapshot.cursor.char]?.char ?? word.separator;
    const typo = typoEvery > 0 && index % typoEvery === typoEvery - 1 && expected !== " ";
    engine.insert(typo ? "#" : expected, at);
    at += 110 + (index % 5) * 7;
    index++;
  }
  return [...engine.events];
}

/** Streams keystrokes in acknowledged batches, paced like the client (a few per second). */
async function stream(socket: ClientSocket, events: EngineEvent[], batch = 40) {
  let from = 0;
  while (from < events.length) {
    await new Promise((resolve) => setTimeout(resolve, 150));
    const received = ok(
      await socket.emitWithAck("race:progress", { from, events: events.slice(from, from + batch) }),
    ).received;
    // A race that has ended acknowledges without accepting: fail instead of spinning.
    if (received <= from) throw new Error(`Progress not accepted after ${String(from)} events`);
    from = received;
  }
}

async function submit(client: TestClient, assignment: RaceAssignment, events: EngineEvent[]) {
  // The test's wall-clock check compares with the issue time: make the run plausible.
  await prisma.typingAttempt.update({
    where: { id: assignment.attemptId },
    data: { startedAt: new Date(Date.now() - 20 * 60_000) },
  });
  return client.post(`/tests/${assignment.attemptId}/submit`, { events, flags: [] });
}

/**
 * Everyone ready in a fresh private room; resolves with each player's assignment. Then a
 * minute of racing passes on the server's (shared) clock, unless `elapse` is false: races
 * started together must advance the clock once, after all have started.
 */
async function startPrivateRace(names: Name[], elapse = true) {
  const [host, ...guests] = names.map(user);
  if (!host) throw new Error("no host");
  const room = ok(
    await host.socket.emitWithAck("room:create", {
      maxPlayers: names.length,
      settings: { wordCount: 10, timeLimitSeconds: 60 },
    }),
  );
  for (const guest of guests) ok(await guest.socket.emitWithAck("room:join", { code: room.code }));
  for (const player of [host, ...guests]) {
    ok(await player.socket.emitWithAck("room:ready", { ready: true }));
  }
  const assignments = names.map((name) => next(user(name).socket, "race:assignment"));
  const racing = next(host.socket, "room:state", stateIs("IN_PROGRESS"));
  ok(await host.socket.emitWithAck("room:start", {}));
  const result = {
    code: room.code,
    competitionId: room.competitionId,
    assignments: await Promise.all(assignments),
  };
  await racing;
  if (elapse) advance(60_000); // a minute of racing passes on the server's clock
  return result;
}

async function resultsOf(competitionId: string) {
  return prisma.competitionResult.findMany({
    where: { participant: { competitionId } },
    include: { participant: { include: { user: { select: { username: true } } } } },
  });
}

beforeAll(async () => {
  server = await startTestServer(createApp());
  sockets = createSocketServer(server.server, {
    timings: {
      countdownMs: 300,
      submissionGraceMs: GRACE_MS,
      lobbyReconnectMs: 400,
      standingsIntervalMs: 100,
      autoStartMs: 600,
      raceMsOverride: RACE_MS,
    },
    matchmaking: { tickMs: 100, timeoutMs: 1500 },
    now: () => Date.now() + skew,
  });
  for (const [index, name] of NAMES.entries()) {
    const http = await new TestClient(server.baseUrl).prime();
    const username = usernames[index] ?? "";
    const response = await http.post("/auth/register", {
      email: emails[index],
      username,
      password: "correct horse battery",
    });
    expect(response.status).toBe(201);
    const socket = open(http);
    await connected(socket);
    users.set(name, { http, socket, username });
  }
});

afterAll(async () => {
  for (const socket of opened) socket.disconnect();
  await sockets.close();
  // Races the test users hosted or joined (rooms everyone left keep only their host).
  const competitions = await prisma.competition.findMany({
    where: {
      OR: [
        { host: { email: { in: emails } } },
        { participants: { some: { user: { email: { in: emails } } } } },
      ],
    },
    select: { id: true },
  });
  await prisma.user.deleteMany({ where: { email: { in: emails } } });
  await prisma.competition.deleteMany({
    where: { id: { in: competitions.map((row) => row.id) } },
  });
  await server.close();
});

describe("connections and validation", () => {
  it("lets visitors sync clocks but not race", async () => {
    const visitor = open();
    await connected(visitor);
    expect((await visitor.emitWithAck("time:ping", { clientSentAt: 1 })).clientSentAt).toBe(1);
    expect(await visitor.emitWithAck("room:create", {})).toMatchObject({
      ok: false,
      error: { code: "UNAUTHORIZED" },
    });
    expect(await visitor.emitWithAck("queue:join", {})).toMatchObject({
      ok: false,
      error: { code: "UNAUTHORIZED" },
    });
  });

  it("refuses foreign origins and invalid tokens", async () => {
    await expect(connected(open(undefined, "https://evil.example"))).rejects.toThrow(
      "FORBIDDEN_ORIGIN",
    );
    const forged: ClientSocket = connect(server.baseUrl, {
      path: SOCKET_PATH,
      transports: ["websocket"],
      extraHeaders: { authorization: "Bearer not-a-token" },
      reconnection: false,
    });
    opened.push(forged);
    await expect(connected(forged)).rejects.toThrow("UNAUTHORIZED");
  });

  it("validates every payload", async () => {
    const { socket } = user("host");
    for (const [event, payload] of [
      ["room:join", { code: "nope" }],
      ["room:create", { maxPlayers: 50 }],
      ["race:progress", { from: -1, events: [] }],
      ["race:progress", { from: 0, events: [{ type: "insert", text: "a" }] }],
      ["queue:join", { language: "xx" }],
    ] as const) {
      expect(await socket.emitWithAck(event as "room:join", payload as never)).toMatchObject({
        ok: false,
        error: { code: "VALIDATION_FAILED" },
      });
    }
    expect(await socket.emitWithAck("room:join", { code: "ZZZZZZ" })).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
    expect(await socket.emitWithAck("race:progress", { from: 0, events: [] })).toMatchObject({
      ok: false,
      error: { code: "INVALID_STATE" },
    });
  });
});

describe("a two-player race", () => {
  let race: Awaited<ReturnType<typeof startPrivateRace>>;
  let events: EngineEvent[][];

  it("follows the state machine and closes the door at the countdown", async () => {
    const room = ok(await user("host").socket.emitWithAck("room:create", {}));
    // Not enough players ready: no start; guests can't start.
    expect(await user("host").socket.emitWithAck("room:start", {})).toMatchObject({
      ok: false,
      error: { code: "INVALID_STATE" },
    });
    ok(await user("bob").socket.emitWithAck("room:join", { code: room.code }));
    ok(await user("host").socket.emitWithAck("room:ready", { ready: true }));
    ok(await user("bob").socket.emitWithAck("room:ready", { ready: true }));
    expect(await user("bob").socket.emitWithAck("room:start", {})).toMatchObject({
      ok: false,
      error: { code: "FORBIDDEN" },
    });
    ok(await user("bob").socket.emitWithAck("room:leave", {}));
    ok(await user("host").socket.emitWithAck("room:leave", {}));

    race = await startPrivateRace(["host", "bob"]);
    const [first, second] = race.assignments;
    expect(first?.setup.customText).toBe(second?.setup.customText);
    expect(first?.attemptId).not.toBe(second?.attemptId);
    // Late joining: the race has started.
    expect(await user("eve").socket.emitWithAck("room:join", { code: race.code })).toMatchObject({
      ok: false,
      error: { code: "INVALID_STATE" },
    });
  });

  it("builds live standings from validated keystrokes", async () => {
    const [hostAssignment, bobAssignment] = race.assignments;
    if (!hostAssignment || !bobAssignment) throw new Error("missing assignments");
    events = [play(hostAssignment, 4), play(bobAssignment)];

    const standings = next(user("host").socket, "race:standings", (event) =>
      event.players.every((player) => player.finished),
    );
    await stream(user("bob").socket, events[1] ?? []);
    await stream(user("host").socket, events[0] ?? []);
    const live = await standings;
    const bob = live.players.find((player) => player.username === user("bob").username);
    const host = live.players.find((player) => player.username === user("host").username);
    expect(bob).toMatchObject({ position: 1, progress: 1, finished: true, rejected: false });
    expect(host?.position).toBe(2);
    expect(host?.accuracy).toBeLessThan(bob?.accuracy ?? 0);
    expect(bob?.wpm).toBeGreaterThan(50);

    // A resend after a lost acknowledgement is harmless; a gap asks to resume.
    expect(
      ok(
        await user("bob").socket.emitWithAck("race:progress", {
          from: 0,
          events: events[1]?.slice(0, 5) ?? [],
        }),
      ),
    ).toEqual({ received: events[1]?.length });
  });

  it("ranks server-scored submissions and stores them exactly once", async () => {
    const [hostAssignment, bobAssignment] = race.assignments;
    if (!hostAssignment || !bobAssignment) throw new Error("missing assignments");
    const finished = next(user("host").socket, "room:state", stateIs("FINISHED"));
    // The results screen's last update: race counts arrive after the stored results.
    const counted = next(user("host").socket, "room:state", (room) =>
      room.players.some((player) => player.races !== null),
    );
    expect((await submit(user("host").http, hostAssignment, events[0] ?? [])).status).toBe(200);
    expect((await submit(user("bob").http, bobAssignment, events[1] ?? [])).status).toBe(200);
    const state = await finished;
    const byName = new Map(state.players.map((player) => [player.username, player]));
    expect(byName.get(user("bob").username)).toMatchObject({ place: 1, outcome: "FINISHED" });
    expect(byName.get(user("host").username)?.place).toBe(2);
    for (const player of state.players) {
      // Each run's time, and the speed chart: typed characters per second, never decreasing.
      expect(player.result?.durationMs).toBeGreaterThan(0);
      expect(player.trace?.length).toBeGreaterThan(0);
      const trace = player.trace ?? [];
      expect(trace.every((chars, index) => index === 0 || chars >= (trace[index - 1] ?? 0))).toBe(
        true,
      );
    }
    const final = await counted;
    for (const player of final.players) expect(player.races).toBeGreaterThanOrEqual(1);

    // Duplicate submission: refused, nothing stored twice (and the end timer adds nothing).
    expect((await submit(user("bob").http, bobAssignment, events[1] ?? [])).status).toBe(409);
    await new Promise((resolve) => setTimeout(resolve, RACE_MS + GRACE_MS));
    const competition = await prisma.competition.findUniqueOrThrow({
      where: { id: race.competitionId },
    });
    expect(competition).toMatchObject({ status: "COMPLETED", roomCode: null, type: "PRIVATE" });
    const results = await resultsOf(race.competitionId);
    expect(results).toHaveLength(2);
    expect(new Set(results.map((row) => row.attemptId)).size).toBe(2);
  });

  it("shows the race in each player's history and results, to participants only", async () => {
    const history = await user("bob").http.get("/races/history");
    expect(history.status).toBe(200);
    const body = (await history.json()) as { data: { competitionId: string; place: number }[] };
    expect(body.data[0]).toMatchObject({ competitionId: race.competitionId, place: 1 });

    const result = await user("host").http.get(`/races/results/${race.competitionId}`);
    expect(result.status).toBe(200);
    const detail = (await result.json()) as { data: { participants: { place: number }[] } };
    expect(detail.data.participants.map((participant) => participant.place)).toEqual([1, 2]);
    expect((await user("eve").http.get(`/races/results/${race.competitionId}`)).status).toBe(404);

    // Leaving a finished room changes nothing on record.
    ok(await user("host").socket.emitWithAck("room:leave", {}));
    ok(await user("bob").socket.emitWithAck("room:leave", {}));
    expect(await resultsOf(race.competitionId)).toHaveLength(2);
  });
});

describe("anti-cheat", () => {
  it("rejects impossible and malformed progress and doesn't verify those runs", async () => {
    const race = await startPrivateRace(["host", "bob", "eve"]);
    const [hostAssignment, bobAssignment, eveAssignment] = race.assignments;
    if (!hostAssignment || !bobAssignment || !eveAssignment) throw new Error("missing");

    // Eve's keystrokes claim twenty minutes of typing: more time than the race has run.
    const slow = play(eveAssignment).map((event) =>
      "at" in event ? { ...event, at: event.at * 200 } : event,
    );
    expect(
      await user("eve").socket.emitWithAck("race:progress", { from: 0, events: slow }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_PROGRESS" },
    });
    // Once rejected, always rejected.
    expect(
      await user("eve").socket.emitWithAck("race:progress", { from: 0, events: [] }),
    ).toMatchObject({ ok: false, error: { code: "INVALID_PROGRESS" } });

    // Bob streams a clean run but then submits a different one.
    const clean = play(bobAssignment);
    await stream(user("bob").socket, clean.slice(0, 20));
    const swapped = play(bobAssignment, 3);

    // The host's timestamps go backwards: malformed.
    const backwards = play(hostAssignment).slice(0, 6).reverse();
    expect(
      await user("host").socket.emitWithAck("race:progress", { from: 0, events: backwards }),
    ).toMatchObject({ ok: false, error: { code: "INVALID_PROGRESS" } });

    const finished = next(user("bob").socket, "room:state", stateIs("FINISHED"));
    const flagsOf = async (response: Response) =>
      ((await response.json()) as { data: { integrity: { flags: string[] } } }).data.integrity
        .flags;
    expect(
      await flagsOf(await submit(user("eve").http, eveAssignment, play(eveAssignment))),
    ).toContain("RACE_PROGRESS_REJECTED");
    expect(await flagsOf(await submit(user("bob").http, bobAssignment, swapped))).toContain(
      "RACE_STREAM_MISMATCH",
    );
    await submit(user("host").http, hostAssignment, play(hostAssignment));
    const state = await finished;
    // Only verified runs are placed.
    expect(state.players.filter((player) => player.place !== null)).toHaveLength(0);
    expect(state.players.every((player) => player.outcome === "DNF")).toBe(true);
    for (const name of ["host", "bob", "eve"] as const) {
      ok(await user(name).socket.emitWithAck("room:leave", {}));
    }
  });

  it("rate limits bursts of requests", async () => {
    const acks = await Promise.all(
      Array.from({ length: 8 }, () => user("kim").socket.emitWithAck("room:leave", {})),
    );
    expect(acks.some((ack) => !ack.ok && ack.error.code === "RATE_LIMITED")).toBe(true);
  });
});

describe("reliability", () => {
  it("runs simultaneous races independently", async () => {
    const [left, right] = await Promise.all([
      startPrivateRace(["host", "bob"], false),
      startPrivateRace(["eve", "ann"], false),
    ]);
    advance(60_000);
    expect(left.code).not.toBe(right.code);
    const pairs = [
      [left, ["host", "bob"]],
      [right, ["eve", "ann"]],
    ] as const;
    const done = pairs.map(([race, names]) =>
      next(
        user(names[0]).socket,
        "room:state",
        (room) => room.code === race.code && room.state === "FINISHED",
      ),
    );
    await Promise.all(
      pairs.flatMap(([race, names]) =>
        names.map(async (name, index) => {
          const assignment = race.assignments[index];
          if (!assignment) throw new Error("missing");
          const events = play(assignment);
          await stream(user(name).socket, events);
          expect((await submit(user(name).http, assignment, events)).status).toBe(200);
        }),
      ),
    );
    await Promise.all(done);
    for (const [race, names] of pairs) {
      const results = await resultsOf(race.competitionId);
      expect(results.map((row) => row.participant.user.username).sort()).toEqual(
        names.map((name) => user(name).username).sort(),
      );
    }
    for (const name of ["host", "bob", "eve", "ann"] as const) {
      ok(await user(name).socket.emitWithAck("room:leave", {}));
    }
  });

  it("survives a reconnect mid-race and ends on time when a player vanishes", async () => {
    const race = await startPrivateRace(["host", "joe"]);
    const [hostAssignment, joeAssignment] = race.assignments;
    if (!hostAssignment || !joeAssignment) throw new Error("missing");

    // Joe's connection drops and comes back: the assignment and room are sent again,
    // and his progress continues where the server left off.
    const joeEvents = play(joeAssignment);
    await stream(user("joe").socket, joeEvents.slice(0, 10));
    const away = next(user("host").socket, "room:state", (room) =>
      room.players.some((player) => player.username === user("joe").username && !player.connected),
    );
    user("joe").socket.disconnect();
    await away;
    const again = open(user("joe").http);
    const reassigned = next(again, "race:assignment");
    await connected(again);
    expect((await reassigned).attemptId).toBe(joeAssignment.attemptId);
    users.set("joe", { ...user("joe"), socket: again });
    expect(ok(await again.emitWithAck("race:progress", { from: 25, events: [] })).received).toBe(
      10,
    );
    await stream(again, joeEvents);

    // The host disappears for good and never submits: the server ends the race at the
    // time limit plus grace, with the host unplaced.
    user("host").socket.disconnect();
    const finished = next(again, "room:state", stateIs("FINISHED"), RACE_MS + GRACE_MS + 4000);
    expect((await submit(user("joe").http, joeAssignment, joeEvents)).status).toBe(200);
    const state = await finished;
    const byName = new Map(state.players.map((player) => [player.username, player]));
    expect(byName.get(user("joe").username)?.place).toBe(1);
    expect(byName.get(user("host").username)).toMatchObject({ place: null, outcome: "DNF" });
    expect(await resultsOf(race.competitionId)).toHaveLength(2);

    const host = open(user("host").http);
    await connected(host);
    users.set("host", { ...user("host"), socket: host });
    ok(await host.emitWithAck("room:leave", {}));
    ok(await again.emitWithAck("room:leave", {}));
  });

  /**
   * Holds the countdown inside its text selection (a passage race awaits the database)
   * until `release` is called, so a departure can land in the middle of it.
   */
  function holdTextSelection() {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const original = raceRepository.randomPassage.bind(raceRepository);
    const spy = vi
      .spyOn(raceRepository, "randomPassage")
      .mockImplementationOnce(async (...args) => {
        await gate;
        return original(...args);
      });
    return {
      release: () => {
        release();
      },
      restore: () => {
        spy.mockRestore();
      },
    };
  }

  async function passageRoom(names: Name[]) {
    const [host, ...guests] = names.map(user);
    if (!host) throw new Error("no host");
    const room = ok(
      await host.socket.emitWithAck("room:create", {
        maxPlayers: names.length,
        settings: { text: "passage", timeLimitSeconds: 60 },
      }),
    );
    for (const guest of guests)
      ok(await guest.socket.emitWithAck("room:join", { code: room.code }));
    for (const player of [host, ...guests]) {
      ok(await player.socket.emitWithAck("room:ready", { ready: true }));
    }
    return room;
  }

  it("doesn't race a player who leaves while the countdown is issuing tests", async () => {
    const room = await passageRoom(["eve", "ann", "joe"]);
    const hold = holdTextSelection();
    const joeAssigned = next(user("joe").socket, "race:assignment", () => true, 1500);
    const assignments = ["eve", "ann"].map((name) =>
      next(user(name as Name).socket, "race:assignment"),
    );
    const racing = next(user("eve").socket, "room:state", stateIs("IN_PROGRESS"));
    const started = user("eve").socket.emitWithAck("room:start", {});
    ok(await user("joe").socket.emitWithAck("room:leave", {}));
    hold.release();
    ok(await started);
    hold.restore();

    const [eveTest, annTest] = await Promise.all(assignments);
    await expect(joeAssigned).rejects.toThrow("Timed out");
    const participants = await prisma.competitionParticipant.findMany({
      where: { competitionId: room.competitionId },
      select: { user: { select: { username: true } } },
    });
    expect(participants.map((row) => row.user.username).sort()).toEqual(
      [user("eve").username, user("ann").username].sort(),
    );

    // The race finishes and stores both results (no standing for the player who left).
    await racing;
    advance(60_000);
    const finished = next(user("eve").socket, "room:state", stateIs("FINISHED"));
    if (!eveTest || !annTest) throw new Error("missing assignments");
    expect((await submit(user("eve").http, eveTest, play(eveTest))).status).toBe(200);
    expect((await submit(user("ann").http, annTest, play(annTest))).status).toBe(200);
    await finished;
    expect(await resultsOf(room.competitionId)).toHaveLength(2);
    for (const name of ["eve", "ann"] as const) {
      ok(await user(name).socket.emitWithAck("room:leave", {}));
    }
  });

  it("abandons a countdown that fell back to the lobby while issuing tests", async () => {
    const room = await passageRoom(["eve", "ann"]);
    const hold = holdTextSelection();
    const eveAssigned = next(user("eve").socket, "race:assignment", () => true, 1500);
    const started = user("eve").socket.emitWithAck("room:start", {});
    ok(await user("ann").socket.emitWithAck("room:leave", {}));
    hold.release();
    await started;
    hold.restore();

    await expect(eveAssigned).rejects.toThrow("Timed out");
    expect(
      await prisma.competitionParticipant.count({ where: { competitionId: room.competitionId } }),
    ).toBe(0);
    expect(ok(await user("eve").socket.emitWithAck("room:leave", {}))).toBeNull();
  });

  it("cancels a race everyone abandons and records it", async () => {
    const race = await startPrivateRace(["eve", "ann"]);
    ok(await user("eve").socket.emitWithAck("room:leave", {}));
    ok(await user("ann").socket.emitWithAck("room:leave", {}));
    const competition = await prisma.competition.findUniqueOrThrow({
      where: { id: race.competitionId },
      include: { participants: true },
    });
    expect(competition.status).toBe("CANCELLED");
    expect(competition.participants.every((participant) => participant.status === "LEFT")).toBe(
      true,
    );
    expect(await resultsOf(race.competitionId)).toHaveLength(0);
  });

  it("after a restart, closes orphaned races and never stores their results later", async () => {
    const race = await startPrivateRace(["eve", "ann"]);
    // What boot does after a crash: every race the previous process left open is closed.
    await raceRepository.cancelOrphaned(new Date());
    expect(
      (await prisma.competition.findUniqueOrThrow({ where: { id: race.competitionId } })).status,
    ).toBe("CANCELLED");
    // Late submissions to that race are plain tests now; finishing writes nothing.
    for (const [index, name] of (["eve", "ann"] as const).entries()) {
      const assignment = race.assignments[index];
      if (!assignment) throw new Error("missing");
      const events = play(assignment);
      await stream(user(name).socket, events);
      expect((await submit(user(name).http, assignment, events)).status).toBe(200);
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(
      (await prisma.competition.findUniqueOrThrow({ where: { id: race.competitionId } })).status,
    ).toBe("CANCELLED");
    expect(await resultsOf(race.competitionId)).toHaveLength(0);
    ok(await user("eve").socket.emitWithAck("room:leave", {}));
    ok(await user("ann").socket.emitWithAck("room:leave", {}));
  });

  it("keeps a lobby seat across a short reconnect, then frees it", async () => {
    const room = ok(await user("bob").socket.emitWithAck("room:create", { maxPlayers: 2 }));
    ok(await user("kim").socket.emitWithAck("room:join", { code: room.code }));
    expect(await user("eve").socket.emitWithAck("room:join", { code: room.code })).toMatchObject({
      ok: false,
      error: { code: "ROOM_FULL" },
    });
    user("kim").socket.disconnect();
    const again = open(user("kim").http);
    const resent = next(again, "room:state", (state) => state.code === room.code);
    await connected(again);
    users.set("kim", { ...user("kim"), socket: again });
    expect(
      (await resent).players.find((player) => player.username === user("kim").username)?.connected,
    ).toBe(true);

    const released = next(user("bob").socket, "room:state", (state) => state.players.length === 1);
    again.disconnect();
    expect((await released).players[0]?.isHost).toBe(true);
    ok(await user("bob").socket.emitWithAck("room:leave", {}));
    const kim = open(user("kim").http);
    await connected(kim);
    users.set("kim", { ...user("kim"), socket: kim });
  });

  it("lets the host change settings one field at a time", async () => {
    const room = ok(await user("host").socket.emitWithAck("room:create", {}));
    ok(await user("bob").socket.emitWithAck("room:join", { code: room.code }));
    ok(await user("bob").socket.emitWithAck("room:ready", { ready: true }));
    ok(await user("host").socket.emitWithAck("room:settings", { settings: { wordCount: 10 } }));
    const updated = ok(
      await user("host").socket.emitWithAck("room:settings", {
        settings: { timeLimitSeconds: 60 },
        maxPlayers: 3,
      }),
    );
    expect(updated.settings).toMatchObject({ wordCount: 10, timeLimitSeconds: 60 });
    expect(updated.players.every((player) => !player.ready)).toBe(true);
    expect(
      await user("bob").socket.emitWithAck("room:settings", { settings: { wordCount: 50 } }),
    ).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
    ok(await user("bob").socket.emitWithAck("room:leave", {}));
    ok(await user("host").socket.emitWithAck("room:leave", {}));
  });
});

describe("public rooms and rematches", () => {
  it("starts a public room by itself once a second player is in, and stops below two", async () => {
    const first = ok(await user("host").socket.emitWithAck("room:quick", {}));
    expect(first).toMatchObject({ visibility: "PUBLIC", maxPlayers: 20, autoStartAt: null });
    expect(first.settings.wordCount).toBe(75);
    // A second player starts the timer; leaving below two stops it.
    const joined = ok(await user("bob").socket.emitWithAck("room:quick", {}));
    expect(joined.code).toBe(first.code);
    expect(joined.autoStartAt).not.toBeNull();
    const stopped = next(user("host").socket, "room:state", (room) => room.autoStartAt === null);
    ok(await user("bob").socket.emitWithAck("room:leave", {}));
    await stopped;

    // Back to two: nobody readies, yet the countdown begins on the timer. A third player
    // joining meanwhile neither resets the timer nor is left out.
    const again = ok(await user("bob").socket.emitWithAck("room:quick", {}));
    const third = ok(await user("eve").socket.emitWithAck("room:quick", {}));
    expect(third.autoStartAt).toBe(again.autoStartAt);
    const listed = (
      (await (await user("ann").http.get("/races/public")).json()) as {
        data: { code: string; startsInMs: number | null }[];
      }
    ).data;
    expect(listed.find((room) => room.code === first.code)?.startsInMs).toBeGreaterThan(0);
    const assignments = (["host", "bob", "eve"] as const).map((name) =>
      next(user(name).socket, "race:assignment"),
    );
    const countdown = await next(user("host").socket, "room:state", stateIs("COUNTDOWN"));
    const issued = await Promise.all(assignments);
    expect(issued).toHaveLength(3);
    // Everyone read the race's text in the lobby: it is the text they race on.
    expect(countdown.preview).toBeTruthy();
    for (const assignment of issued) expect(assignment.setup.customText).toBe(countdown.preview);
    const stats = (
      (await (await user("ann").http.get("/races/live")).json()) as {
        data: { online: number; racing: { races: number; players: number } };
      }
    ).data;
    expect(stats.racing.players).toBeGreaterThanOrEqual(3);
    expect(stats.online).toBeGreaterThanOrEqual(3);
    for (const name of ["host", "bob", "eve"] as const) {
      ok(await user(name).socket.emitWithAck("room:leave", {}));
    }
  });

  it("lets the host start a private room without waiting for readiness, then rematch", async () => {
    const room = ok(await user("host").socket.emitWithAck("room:create", {}));
    ok(await user("bob").socket.emitWithAck("room:join", { code: room.code }));
    // Link-only rooms are listed in the lobby, but without their code or host.
    const lobby = (
      (await (await user("ann").http.get("/races/public")).json()) as {
        data: { code: string | null; visibility: string; host: string }[];
      }
    ).data;
    expect(lobby).toContainEqual(
      expect.objectContaining({ visibility: "PRIVATE", code: null, host: "" }),
    );
    expect(lobby.some((listed) => listed.code === room.code)).toBe(false);
    // Nobody is ready: the host can still start, and a guest still can't.
    expect(await user("bob").socket.emitWithAck("room:start", {})).toMatchObject({
      ok: false,
      error: { code: "FORBIDDEN" },
    });
    // Not over yet: no rematch.
    expect(await user("bob").socket.emitWithAck("room:rematch", {})).toMatchObject({
      ok: false,
      error: { code: "INVALID_STATE" },
    });
    const finished = next(user("bob").socket, "room:state", stateIs("FINISHED"), 15_000);
    ok(await user("host").socket.emitWithAck("room:start", {}));
    await finished;
    const played = (
      (await (await user("ann").http.get("/races/played")).json()) as {
        data: { total: { today: number }; languages: { language: string; today: number }[] };
      }
    ).data;
    expect(played.total.today).toBeGreaterThanOrEqual(1);
    expect(played.languages.find((row) => row.language === "en")?.today).toBeGreaterThanOrEqual(1);

    // Bob reopens the room; the host sees its code and follows him into the same one.
    const offered = next(user("host").socket, "room:state", (state) => state.nextCode !== null);
    const rematch = ok(await user("bob").socket.emitWithAck("room:rematch", {}));
    expect(rematch).toMatchObject({ visibility: "PRIVATE", state: "WAITING" });
    expect(rematch.settings).toEqual(room.settings);
    expect((await offered).nextCode).toBe(rematch.code);
    const joined = ok(await user("host").socket.emitWithAck("room:rematch", {}));
    expect(joined.code).toBe(rematch.code);
    expect(joined.players.map((player) => player.username).sort()).toEqual(
      [user("host").username, user("bob").username].sort(),
    );
    ok(await user("host").socket.emitWithAck("room:leave", {}));
    ok(await user("bob").socket.emitWithAck("room:leave", {}));
  });
});

describe("matchmaking", () => {
  it("matches two searching players into one closed race, once", async () => {
    const host = user("host");
    const bob = user("bob");
    const matches = [next(host.socket, "queue:matched"), next(bob.socket, "queue:matched")];
    const status = ok(await host.socket.emitWithAck("queue:join", { language: "en" }));
    expect(status).toMatchObject({ language: "en", skill: null, rangeWpm: null });
    // Joining again while searching changes nothing.
    expect(ok(await host.socket.emitWithAck("queue:join", {})).queuedAt).toBe(status.queuedAt);
    ok(await bob.socket.emitWithAck("queue:join", {}));
    const [first, second] = await Promise.all(matches);
    expect(first?.code).toBe(second?.code);
    const code = first?.code ?? "";

    const room = ok(await host.socket.emitWithAck("room:join", { code }));
    expect(room).toMatchObject({ visibility: "MATCH", state: "COUNTDOWN" });
    // Nobody else can enter a matched race, and racers can't queue again meanwhile.
    expect(await user("eve").socket.emitWithAck("room:join", { code })).toMatchObject({
      ok: false,
    });
    expect(await host.socket.emitWithAck("queue:join", {})).toMatchObject({
      ok: false,
      error: { code: "INVALID_STATE" },
    });
    const records = await prisma.matchmakingRecord.findMany({
      where: { user: { username: { in: [host.username, bob.username] } } },
    });
    expect(records).toHaveLength(2);
    expect(records.every((record) => record.outcome === "MATCHED")).toBe(true);
    expect(new Set(records.map((record) => record.competitionId)).size).toBe(1);

    // One player leaves during the countdown: a matched race has no lobby, so it's cancelled.
    const cancelled = next(bob.socket, "room:state", stateIs("CANCELLED"));
    ok(await host.socket.emitWithAck("room:leave", {}));
    expect((await cancelled).reason).toMatch(/left/);
    ok(await bob.socket.emitWithAck("room:leave", {}));
  });

  it("ends searches on cancel, disconnect and timeout, and records each", async () => {
    const eve = user("eve");
    ok(await eve.socket.emitWithAck("queue:join", {}));
    ok(await eve.socket.emitWithAck("queue:leave", {}));

    // A disconnect (last tab closed) ends the search.
    ok(await user("ann").socket.emitWithAck("queue:join", {}));
    user("ann").socket.disconnect();
    await new Promise((resolve) => setTimeout(resolve, 200));
    const ann = open(user("ann").http);
    await connected(ann);
    users.set("ann", { ...user("ann"), socket: ann });

    // Nobody else is searching: the search times out.
    const ended = next(eve.socket, "queue:ended");
    ok(await eve.socket.emitWithAck("queue:join", {}));
    expect(await ended).toEqual({ reason: "timeout" });

    const outcomes = async (username: string) =>
      (
        await prisma.matchmakingRecord.findMany({
          where: { user: { username } },
          orderBy: { resolvedAt: "asc" },
        })
      ).map((record) => record.outcome);
    expect(await outcomes(eve.username)).toEqual(["CANCELLED", "TIMED_OUT"]);
    expect(await outcomes(user("ann").username)).toEqual(["CANCELLED"]);
  });

  it("stops searching when the player opens a room instead", async () => {
    const joe = user("joe");
    ok(await joe.socket.emitWithAck("queue:join", {}));
    ok(await joe.socket.emitWithAck("room:create", {}));
    // Joe is in a room now, so Kim finds no one.
    const kimMatched = next(user("kim").socket, "queue:matched", () => true, 500);
    ok(await user("kim").socket.emitWithAck("queue:join", {}));
    await expect(kimMatched).rejects.toThrow("Timed out");
    ok(await user("kim").socket.emitWithAck("queue:leave", {}));
    const joeRecords = await prisma.matchmakingRecord.findMany({
      where: { user: { username: joe.username } },
    });
    expect(joeRecords.map((record) => record.outcome)).toEqual(["CANCELLED"]);
    ok(await joe.socket.emitWithAck("room:leave", {}));
  });
});
