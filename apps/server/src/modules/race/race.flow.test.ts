import { randomUUID } from "node:crypto";

import {
  buildTest,
  graphemes,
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
const NAMES = ["host", "bob", "eve", "ann", "joe", "kim", "max", "lou"] as const;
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

/**
 * Types the assigned text like a person (110–138 ms per key), optionally with typos, each
 * fixed at once with a backspace: races don't move past a wrong word.
 */
function play(assignment: RaceAssignment, typoEvery = 0): EngineEvent[] {
  const engine = new TypingEngine(buildTest(assignment.setup, assignment.seed).engine);
  let at = 1000;
  let index = 0;
  const tick = () => {
    at += 110 + (index % 5) * 7;
    index++;
  };
  while (engine.status !== "finished") {
    const snapshot = engine.snapshot(at);
    const word = snapshot.words[snapshot.cursor.word];
    if (!word) break;
    const expected = word.chars[snapshot.cursor.char]?.char ?? word.separator;
    const typo = typoEvery > 0 && index % typoEvery === typoEvery - 1 && expected !== " ";
    if (typo) {
      engine.insert("#", at);
      tick();
      engine.deleteBackward(at);
      tick();
    }
    engine.insert(expected, at);
    tick();
  }
  return [...engine.events];
}

/** Mashes `keys` wrong letters, a space after every five: wrong words that never advance. */
function mash(assignment: RaceAssignment, keys: number): EngineEvent[] {
  const engine = new TypingEngine(buildTest(assignment.setup, assignment.seed).engine);
  let at = 1000;
  for (let key = 1; key <= keys; key++) {
    engine.insert(key % 6 === 0 ? " " : "#", at);
    at += 120;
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
 * A fresh private room: the second player starts the countdown and the others join during
 * it. Resolves with each player's assignment. Then a minute of racing passes on the server's
 * (shared) clock, unless `elapse` is false: races started together must advance the clock
 * once, after all have started.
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
  const assignments = names.map((name) => next(user(name).socket, "race:assignment"));
  const racing = next(host.socket, "room:state", stateIs("IN_PROGRESS"));
  for (const guest of guests) ok(await guest.socket.emitWithAck("room:join", { code: room.code }));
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
      countdownMs: 600,
      submissionGraceMs: GRACE_MS,
      lobbyReconnectMs: 400,
      standingsIntervalMs: 100,
      lateJoinCutoffMs: 150,
      raceMsOverride: RACE_MS,
      // Quick Join rooms count down as briefly as the others here; nobody idles out.
      quickJoinWindowMs: 600,
      inactiveMs: 60_000,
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

  it("signs in a connection from a token given in the handshake (cross-site deploys)", async () => {
    // The web app's /api proxy hands the page its access token; the socket server, on
    // another site, never sees the cookie, so the page passes the token in `auth`.
    const issued = (await (await user("ann").http.get("/auth/socket-token")).json()) as {
      data: { token: string | null };
    };
    expect(issued.data.token).toEqual(expect.any(String));
    const socket: ClientSocket = connect(server.baseUrl, {
      path: SOCKET_PATH,
      transports: ["websocket"],
      extraHeaders: { origin: env.CORS_ORIGINS[0] ?? "" },
      auth: { token: issued.data.token },
      reconnection: false,
    });
    opened.push(socket);
    const ready = new Promise<{ signedIn: boolean }>((resolve) => {
      socket.once("session:ready", resolve);
    });
    await connected(socket);
    expect((await ready).signedIn).toBe(true);
    socket.disconnect();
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

  it("starts the countdown with the second player and closes the door at the start", async () => {
    // Alone, the room waits; the second player starts the countdown for both.
    const room = ok(await user("host").socket.emitWithAck("room:create", {}));
    expect(room.state).toBe("WAITING");
    const joined = ok(await user("bob").socket.emitWithAck("room:join", { code: room.code }));
    expect(joined.state).toBe("COUNTDOWN");
    expect(joined.startsAt).not.toBeNull();
    expect(joined.players.map((player) => player.character)).toEqual(["runner", "runner"]);
    // Typing effects are off by default, so racers finish without one.
    expect(joined.players.map((player) => player.effect)).toEqual(["none", "none"]);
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
    events = [play(hostAssignment, 25), play(bobAssignment)];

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

    // The lobby lists the race under way with the leader's progress, closed to joiners.
    const listed = (
      (await (await user("host").http.get("/races/public")).json()) as {
        data: { code: string | null; state: string; progress: number | null; players: number }[];
      }
    ).data.find((room) => room.state === "IN_PROGRESS");
    expect(listed).toMatchObject({ code: null, progress: 1, players: 2 });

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

describe("wrong words in a race", () => {
  it("doesn't move a racer past a wrong word, so mashing keys never finishes or leads", async () => {
    const race = await startPrivateRace(["max", "lou"]);
    const [maxAssignment, louAssignment] = race.assignments;
    if (!maxAssignment || !louAssignment) throw new Error("missing assignments");
    // The race's text needs each word right before the next one.
    expect(maxAssignment.setup.correctWords).toBe(true);
    const junk = mash(maxAssignment, 60);
    const clean = play(louAssignment, 9); // typos, each fixed

    const both = next(user("max").socket, "race:standings", (event) =>
      event.players.some((player) => player.username === user("lou").username && player.finished),
    );
    await stream(user("max").socket, junk);
    await stream(user("lou").socket, clean);
    const live = new Map((await both).players.map((player) => [player.username, player] as const));
    // Max typed 60 keys but is still on the first word: not finished, not ahead.
    expect(live.get(user("max").username)).toMatchObject({ finished: false, progress: 0 });
    // Their caret stays in the first word (of a short test text).
    const first = graphemes(maxAssignment.setup.customText.split(" ")[0] ?? "").length;
    expect(live.get(user("max").username)?.typed).toBeLessThanOrEqual(
      first / graphemes(maxAssignment.setup.customText.trim()).length,
    );
    expect(live.get(user("lou").username)).toMatchObject({ position: 1, progress: 1 });

    // Lou's run with fixed typos is a normal finish; Max leaves, and the race ends.
    const finished = next(user("lou").socket, "room:state", stateIs("FINISHED"));
    expect((await submit(user("lou").http, louAssignment, clean)).status).toBe(200);
    ok(await user("max").socket.emitWithAck("room:leave", {}));
    const state = await finished;
    expect(state.players.find((player) => player.username === user("lou").username)).toMatchObject({
      place: 1,
      outcome: "FINISHED",
      result: { completed: true },
    });
    ok(await user("lou").socket.emitWithAck("room:leave", {}));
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

  it("lets a third player join during the countdown, and races without one who leaves", async () => {
    const room = ok(
      await user("eve").socket.emitWithAck("room:create", {
        maxPlayers: 3,
        settings: { wordCount: 10, timeLimitSeconds: 60 },
      }),
    );
    const assignments = (["eve", "ann", "joe"] as const).map((name) =>
      next(user(name).socket, "race:assignment"),
    );
    const racing = next(user("eve").socket, "room:state", stateIs("IN_PROGRESS"));
    ok(await user("ann").socket.emitWithAck("room:join", { code: room.code }));
    // Joe arrives during the countdown: same text, same start, as everyone else.
    const late = ok(await user("joe").socket.emitWithAck("room:join", { code: room.code }));
    expect(late.state).toBe("COUNTDOWN");
    const [eveTest, annTest, joeTest] = await Promise.all(assignments);
    if (!eveTest || !annTest || !joeTest) throw new Error("missing assignments");
    expect(joeTest.setup.customText).toBe(eveTest.setup.customText);
    expect(joeTest.startsAt).toBe(eveTest.startsAt);
    // ...and leaves before the start: the race goes ahead with the other two.
    ok(await user("joe").socket.emitWithAck("room:leave", {}));
    const started = await racing;
    expect(started.players.find((p) => p.username === user("joe").username)?.outcome).toBe("LEFT");

    advance(60_000);
    const finished = next(user("eve").socket, "room:state", stateIs("FINISHED"));
    expect((await submit(user("eve").http, eveTest, play(eveTest))).status).toBe(200);
    expect((await submit(user("ann").http, annTest, play(annTest))).status).toBe(200);
    const state = await finished;
    const places = state.players.filter((player) => player.place !== null);
    expect(places).toHaveLength(2);
    for (const name of ["eve", "ann"] as const) {
      ok(await user(name).socket.emitWithAck("room:leave", {}));
    }
  });

  it("closes late joining just before the start", async () => {
    const room = ok(await user("eve").socket.emitWithAck("room:create", { maxPlayers: 3 }));
    const racing = next(user("eve").socket, "room:state", stateIs("IN_PROGRESS"));
    ok(await user("ann").socket.emitWithAck("room:join", { code: room.code }));
    await racing;
    expect(await user("joe").socket.emitWithAck("room:join", { code: room.code })).toMatchObject({
      ok: false,
      error: { code: "INVALID_STATE" },
    });
    ok(await user("eve").socket.emitWithAck("room:leave", {}));
    ok(await user("ann").socket.emitWithAck("room:leave", {}));
  });

  it("falls back to waiting when the second player leaves during the countdown", async () => {
    const room = ok(await user("eve").socket.emitWithAck("room:create", {}));
    const counting = next(user("eve").socket, "room:state", stateIs("COUNTDOWN"));
    ok(await user("ann").socket.emitWithAck("room:join", { code: room.code }));
    await counting;
    const waiting = next(user("eve").socket, "room:state", stateIs("WAITING"));
    ok(await user("ann").socket.emitWithAck("room:leave", {}));
    expect((await waiting).startsAt).toBeNull();
    // A new second player starts a new countdown.
    const again = ok(await user("joe").socket.emitWithAck("room:join", { code: room.code }));
    expect(again.state).toBe("COUNTDOWN");
    ok(await user("joe").socket.emitWithAck("room:leave", {}));
    ok(await user("eve").socket.emitWithAck("room:leave", {}));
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
    // A public room with one player waiting: the lobby list shows the seat.
    const room = ok(await user("kim").socket.emitWithAck("room:quick", { language: "ur" }));
    const seats = async () =>
      (
        (await (await user("ann").http.get("/races/public")).json()) as {
          data: { code: string | null; players: number }[];
        }
      ).data.find((listed) => listed.code === room.code)?.players;
    expect(await seats()).toBe(1);

    user("kim").socket.disconnect();
    const again = open(user("kim").http);
    const resent = next(again, "room:state", (state) => state.code === room.code);
    await connected(again);
    users.set("kim", { ...user("kim"), socket: again });
    expect(
      (await resent).players.find((player) => player.username === user("kim").username)?.connected,
    ).toBe(true);
    expect(await seats()).toBe(1);

    // Gone for longer than the grace period: the seat is freed (and the empty room closes).
    again.disconnect();
    await new Promise((resolve) => setTimeout(resolve, 900));
    expect(await seats()).toBeUndefined();
    const kim = open(user("kim").http);
    await connected(kim);
    users.set("kim", { ...user("kim"), socket: kim });
  });

  it("lets the host change settings one field at a time", async () => {
    const room = ok(await user("host").socket.emitWithAck("room:create", {}));
    ok(await user("host").socket.emitWithAck("room:settings", { settings: { wordCount: 10 } }));
    const updated = ok(
      await user("host").socket.emitWithAck("room:settings", {
        settings: { timeLimitSeconds: 60 },
        maxPlayers: 3,
      }),
    );
    expect(updated.settings).toMatchObject({ wordCount: 10, timeLimitSeconds: 60 });
    expect(updated.maxPlayers).toBe(3);
    // Once a second player is in the countdown runs: nobody changes the settings any more,
    // and guests never could.
    ok(await user("bob").socket.emitWithAck("room:join", { code: room.code }));
    expect(
      await user("bob").socket.emitWithAck("room:settings", { settings: { wordCount: 50 } }),
    ).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
    expect(
      await user("host").socket.emitWithAck("room:settings", { settings: { wordCount: 50 } }),
    ).toMatchObject({ ok: false, error: { code: "INVALID_STATE" } });
    ok(await user("bob").socket.emitWithAck("room:leave", {}));
    ok(await user("host").socket.emitWithAck("room:leave", {}));
  });
});

describe("public rooms and rematches", () => {
  it("starts a public room when a second player joins; others join during the countdown", async () => {
    const first = ok(await user("host").socket.emitWithAck("room:quick", {}));
    expect(first).toMatchObject({ visibility: "PUBLIC", maxPlayers: 20, state: "WAITING" });
    expect(first.settings.wordCount).toBe(75);
    const listed = (
      (await (await user("ann").http.get("/races/public")).json()) as {
        data: { code: string; startsInMs: number | null }[];
      }
    ).data;
    // Waiting for a second player: no start time yet.
    expect(listed.find((room) => room.code === first.code)?.startsInMs).toBeNull();

    const assignments = (["host", "bob", "eve"] as const).map((name) =>
      next(user(name).socket, "race:assignment"),
    );
    // The second player starts the countdown; Quick Join still finds the room during it.
    const joined = ok(await user("bob").socket.emitWithAck("room:quick", {}));
    expect(joined).toMatchObject({ code: first.code, state: "COUNTDOWN" });
    const third = ok(await user("eve").socket.emitWithAck("room:quick", {}));
    expect(third.code).toBe(first.code);
    const issued = await Promise.all(assignments);
    expect(issued).toHaveLength(3);
    // Everyone read the race's text in the lobby: it is the text they race on.
    expect(joined.preview).toBeTruthy();
    for (const assignment of issued) {
      expect(assignment.setup.customText).toBe(joined.preview);
      expect(assignment.startsAt).toBe(joined.startsAt);
    }
    // Spectators get the text from the countdown on, to follow each racer's caret in it.
    const watched = ok(await user("ann").socket.emitWithAck("room:watch", { code: first.code }));
    expect(watched.text).toBe(joined.preview);
    ok(await user("ann").socket.emitWithAck("room:unwatch", { code: first.code }));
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

  it("lists link-only rooms without their code, then rematches", async () => {
    const room = ok(await user("host").socket.emitWithAck("room:create", {}));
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
    const finished = next(user("bob").socket, "room:state", stateIs("FINISHED"), 15_000);
    ok(await user("bob").socket.emitWithAck("room:join", { code: room.code }));
    // Not over yet: no rematch.
    expect(await user("bob").socket.emitWithAck("room:rematch", {})).toMatchObject({
      ok: false,
      error: { code: "INVALID_STATE" },
    });
    await finished;
    const played = (
      (await (await user("ann").http.get("/races/played")).json()) as {
        data: { total: { today: number }; languages: { language: string; today: number }[] };
      }
    ).data;
    expect(played.total.today).toBeGreaterThanOrEqual(1);
    expect(played.languages.find((row) => row.language === "en")?.today).toBeGreaterThanOrEqual(1);

    // Bob reopens the room; the host sees its code and follows him into the same one, which
    // starts counting down with the two of them.
    const offered = next(user("host").socket, "room:state", (state) => state.nextCode !== null);
    const rematch = ok(await user("bob").socket.emitWithAck("room:rematch", {}));
    expect(rematch).toMatchObject({ visibility: "PRIVATE", state: "WAITING" });
    expect(rematch.settings).toEqual(room.settings);
    expect((await offered).nextCode).toBe(rematch.code);
    const joined = ok(await user("host").socket.emitWithAck("room:rematch", {}));
    expect(joined).toMatchObject({ code: rematch.code, state: "COUNTDOWN" });
    expect(joined.players.map((player) => player.username).sort()).toEqual(
      [user("host").username, user("bob").username].sort(),
    );
    ok(await user("host").socket.emitWithAck("room:leave", {}));
    ok(await user("bob").socket.emitWithAck("room:leave", {}));
  });
});
describe("results while others race", () => {
  it("places a finisher at once, keeps their place when they move on, and lets them rematch", async () => {
    const race = await startPrivateRace(["kim", "joe", "eve"]);
    const [kimTest, joeTest] = race.assignments;
    if (!kimTest || !joeTest) throw new Error("missing assignments");
    const kim = user("kim");
    const joe = user("joe");
    const kimEvents = play(kimTest);
    const joeEvents = play(joeTest, 25);

    // Kim is through first: placed (with her speed chart) while the others still race.
    const placed = next(joe.socket, "room:state", (room) =>
      room.players.some((player) => player.username === kim.username && player.place === 1),
    );
    await stream(kim.socket, kimEvents);
    expect((await submit(kim.http, kimTest, kimEvents)).status).toBe(200);
    const midway = await placed;
    expect(midway.state).toBe("IN_PROGRESS");
    const kimMidway = midway.players.find((player) => player.username === kim.username);
    expect(kimMidway?.trace?.length).toBeGreaterThan(0);
    for (const player of midway.players.filter((entry) => entry.username !== kim.username)) {
      expect(player).toMatchObject({ place: null, outcome: null, result: null, trace: null });
    }

    // She rematches straight away: a new room, and the old one shows where it went.
    const pointed = next(joe.socket, "room:state", (room) => room.nextCode !== null);
    const rematch = ok(await kim.socket.emitWithAck("room:rematch", {}));
    expect(rematch.code).not.toBe(race.code);
    expect((await pointed).nextCode).toBe(rematch.code);

    // Joe finishes, Eve leaves: Kim keeps her first place although she has moved on.
    const finished = next(joe.socket, "room:state", stateIs("FINISHED"));
    await stream(joe.socket, joeEvents);
    expect((await submit(joe.http, joeTest, joeEvents)).status).toBe(200);
    ok(await user("eve").socket.emitWithAck("room:leave", {}));
    const final = await finished;
    const byName = new Map(final.players.map((player) => [player.username, player]));
    expect(byName.get(kim.username)).toMatchObject({ place: 1, outcome: "FINISHED" });
    expect(byName.get(joe.username)).toMatchObject({ place: 2, outcome: "FINISHED" });
    expect(byName.get(user("eve").username)).toMatchObject({ place: null, outcome: "LEFT" });
    await kim.socket.emitWithAck("room:leave", {});
    await joe.socket.emitWithAck("room:leave", {});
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
