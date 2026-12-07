import { randomUUID } from "node:crypto";

import {
  API_PREFIX,
  buildTest,
  SOCKET_PATH,
  TypingEngine,
  type Ack,
  type ClientToServerEvents,
  type EngineEvent,
  type RaceAssignment,
  type ServerToClientEvents,
} from "@typinglab/shared";
import { io as connect, type Socket } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createApp } from "../../app.js";
import { env } from "../../config/env.js";
import { prisma } from "../../services/database.js";
import { createSocketServer, type SocketServer } from "../../sockets/index.js";
import { TestClient } from "../../test/client.js";
import { startTestServer, type TestServer } from "../../test/http.js";

type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let server: TestServer;
let sockets: SocketServer;
const run = randomUUID().slice(0, 8);
const names = ["host", "bob", "eve"].map((name) => `r${name}_${run}`);
const emails = names.map((name) => `${name}@example.test`);
const users: { http: TestClient; socket: ClientSocket; name: string }[] = [];
const opened: ClientSocket[] = [];

/** A browser-like socket carrying the user's session cookies. */
function open(client?: TestClient): ClientSocket {
  const cookie = client
    ? [...client.jar].map(([name, value]) => `${name}=${value.value}`).join("; ")
    : undefined;
  const socket: ClientSocket = connect(server.baseUrl, {
    path: SOCKET_PATH,
    transports: ["websocket"],
    extraHeaders: { origin: env.CORS_ORIGINS[0] ?? "", ...(cookie && { cookie }) },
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

/** Resolves with the next event that satisfies `match`. */
function next<E extends "room:state" | "race:assignment">(
  socket: ClientSocket,
  event: E,
  match: (payload: Parameters<ServerToClientEvents[E]>[0]) => boolean = () => true,
  timeoutMs = 5000,
): Promise<Parameters<ServerToClientEvents[E]>[0]> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for ${event}`));
    }, timeoutMs);
    const listener = (payload: Parameters<ServerToClientEvents[E]>[0]) => {
      if (!match(payload)) return;
      clearTimeout(timer);
      (socket as unknown as { off: (e: string, l: unknown) => void }).off(event, listener);
      resolve(payload);
    };
    (socket as unknown as { on: (e: string, l: unknown) => void }).on(event, listener);
  });
}

function ok<T>(ack: Ack<T>): T {
  if (!ack.ok) throw new Error(`${ack.error.code}: ${ack.error.message}`);
  return ack.data;
}

/** Types the assigned text like a person (110–138 ms per key). */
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

async function submit(client: TestClient, assignment: RaceAssignment, typoEvery = 0) {
  await prisma.typingAttempt.update({
    where: { id: assignment.attemptId },
    data: { startedAt: new Date(Date.now() - 20 * 60_000) },
  });
  const response = await client.post(`/tests/${assignment.attemptId}/submit`, {
    events: play(assignment, typoEvery),
    flags: [],
  });
  expect(response.status).toBe(200);
}

beforeAll(async () => {
  server = await startTestServer(createApp());
  sockets = createSocketServer(server.server, {
    timings: { countdownMs: 300, submissionGraceMs: 3000, lobbyReconnectMs: 400 },
  });
  for (const [index, name] of names.entries()) {
    const http = await new TestClient(server.baseUrl).prime();
    const email = emails[index] ?? "";
    expect(
      (
        await http.post("/auth/register", {
          email,
          username: name,
          password: "correct horse battery",
        })
      ).status,
    ).toBe(201);
    const socket = open(http);
    await connected(socket);
    users.push({ http, socket, name });
  }
});

afterAll(async () => {
  for (const socket of opened) socket.disconnect();
  await sockets.close();
  const competitions = await prisma.competitionParticipant.findMany({
    where: { user: { email: { in: emails } } },
    select: { competitionId: true },
  });
  await prisma.user.deleteMany({ where: { email: { in: emails } } });
  await prisma.competition.deleteMany({
    where: { id: { in: competitions.map((row) => row.competitionId) } },
  });
  await server.close();
});

const user = (index: number) => {
  const found = users[index];
  if (!found) throw new Error("missing user");
  return found;
};

describe("socket connections", () => {
  it("lets visitors sync clocks but not race", async () => {
    const visitor = open();
    await connected(visitor);
    const pong = await visitor.emitWithAck("time:ping", { clientSentAt: 1 });
    expect(pong.clientSentAt).toBe(1);
    const ack = await visitor.emitWithAck("room:create", {});
    expect(ack).toMatchObject({ ok: false, error: { code: "UNAUTHORIZED" } });
  });

  it("refuses foreign origins and invalid tokens", async () => {
    const foreign: ClientSocket = connect(server.baseUrl, {
      path: SOCKET_PATH,
      transports: ["websocket"],
      extraHeaders: { origin: "https://evil.example" },
      reconnection: false,
    });
    opened.push(foreign);
    await expect(connected(foreign)).rejects.toThrow("FORBIDDEN_ORIGIN");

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
    const { socket } = user(0);
    expect(await socket.emitWithAck("room:join", { code: "nope" })).toMatchObject({
      ok: false,
      error: { code: "VALIDATION_FAILED" },
    });
    expect(await socket.emitWithAck("room:create", { maxPlayers: 50 })).toMatchObject({
      ok: false,
      error: { code: "VALIDATION_FAILED" },
    });
    expect(await socket.emitWithAck("room:join", { code: "ZZZZZZ" })).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
  });
});

describe("a private race", () => {
  let code: string;
  let assignments: RaceAssignment[] = [];

  it("creates a room with an invitation code and seats players", async () => {
    const room = ok(
      await user(0).socket.emitWithAck("room:create", {
        visibility: "PRIVATE",
        maxPlayers: 3,
        settings: { wordCount: 10, timeLimitSeconds: 60 },
      }),
    );
    code = room.code;
    expect(room).toMatchObject({ state: "WAITING", visibility: "PRIVATE" });
    expect(room.players[0]).toMatchObject({ username: names[0], isHost: true, connected: true });

    const joined = ok(await user(1).socket.emitWithAck("room:join", { code: code.toLowerCase() }));
    expect(joined.players.map((player) => player.username)).toEqual([names[0], names[1]]);
    expect(joined.players.every((player) => player.connected)).toBe(true);

    const response = await fetch(`${server.baseUrl}${API_PREFIX}/races/${code}`);
    expect(response.status).toBe(200);
  });

  it("follows the state machine: ready, host-only start, countdown", async () => {
    // Not everyone is ready: the host can't start yet.
    expect(await user(0).socket.emitWithAck("room:start", {})).toMatchObject({
      ok: false,
      error: { code: "INVALID_STATE" },
    });
    ok(await user(0).socket.emitWithAck("room:ready", { ready: true }));
    const ready = ok(await user(1).socket.emitWithAck("room:ready", { ready: true }));
    expect(ready.state).toBe("READY");

    expect(await user(1).socket.emitWithAck("room:start", {})).toMatchObject({
      ok: false,
      error: { code: "FORBIDDEN" },
    });

    const assignmentsArrive = [0, 1].map((index) => next(user(index).socket, "race:assignment"));
    const racing = next(user(1).socket, "room:state", (state) => state.state === "IN_PROGRESS");
    const started = ok(await user(0).socket.emitWithAck("room:start", {}));
    expect(started.state).toBe("COUNTDOWN");
    expect(started.startsAt).toBe((started.countdownStartedAt ?? 0) + 300);

    assignments = await Promise.all(assignmentsArrive);
    // Same text for everyone, a separate attempt each.
    expect(assignments[0]?.setup.customText).toBe(assignments[1]?.setup.customText);
    expect(assignments[0]?.attemptId).not.toBe(assignments[1]?.attemptId);
    expect(assignments[0]?.setup.timeLimitSeconds).toBe(60);

    // Nobody can join once the countdown has begun.
    expect(await user(2).socket.emitWithAck("room:join", { code })).toMatchObject({
      ok: false,
      error: { code: "INVALID_STATE" },
    });
    await racing;
  });

  it("broadcasts clamped, display-only progress", async () => {
    const progress = new Promise<number>((resolve) => {
      user(1).socket.once("race:progress", (event) => {
        resolve(event.progress);
      });
    });
    user(0).socket.emit("race:progress", { chars: 9999 });
    expect(await progress).toBe(1);
  });

  it("ranks server-scored results, not client claims, and stores them", async () => {
    const [hostAssignment, bobAssignment] = assignments;
    if (!hostAssignment || !bobAssignment) throw new Error("missing assignments");
    const finished = next(user(0).socket, "room:state", (state) => state.state === "FINISHED");
    await submit(user(0).http, hostAssignment, 4); // many typos
    await submit(user(1).http, bobAssignment);
    const state = await finished;

    const standings = Object.fromEntries(state.players.map((player) => [player.username, player]));
    expect(standings[names[1] ?? ""]).toMatchObject({ place: 1, outcome: "FINISHED" });
    expect(standings[names[0] ?? ""]?.place).toBe(2);

    const competition = await prisma.competition.findUniqueOrThrow({
      where: { id: state.competitionId },
      include: { participants: { include: { results: true } } },
    });
    expect(competition).toMatchObject({ status: "COMPLETED", roomCode: null, type: "PRIVATE" });
    expect(competition.participants).toHaveLength(2);
    for (const participant of competition.participants) {
      expect(participant.results[0]?.attemptId).not.toBeNull();
    }

    // Leaving a finished room changes nothing on record.
    ok(await user(0).socket.emitWithAck("room:leave", {}));
    const after = await prisma.competitionParticipant.findMany({
      where: { competitionId: state.competitionId },
    });
    expect(after.map((participant) => participant.status).sort()).toEqual(["FINISHED", "FINISHED"]);
  });
});

describe("rooms and connections", () => {
  it("lets only the host change settings, one field at a time, and asks for readiness again", async () => {
    const room = ok(await user(0).socket.emitWithAck("room:create", {}));
    ok(await user(1).socket.emitWithAck("room:join", { code: room.code }));
    ok(await user(1).socket.emitWithAck("room:ready", { ready: true }));

    ok(await user(0).socket.emitWithAck("room:settings", { settings: { wordCount: 10 } }));
    const updated = ok(
      await user(0).socket.emitWithAck("room:settings", {
        settings: { timeLimitSeconds: 60 },
        maxPlayers: 3,
      }),
    );
    expect(updated.settings).toMatchObject({ wordCount: 10, timeLimitSeconds: 60, text: "words" });
    expect(updated.maxPlayers).toBe(3);
    expect(updated.players.every((player) => !player.ready)).toBe(true);

    expect(
      await user(1).socket.emitWithAck("room:settings", { settings: { wordCount: 50 } }),
    ).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
    expect(
      await user(0).socket.emitWithAck("room:settings", { settings: {}, maxPlayers: 1 }),
    ).toMatchObject({ ok: false, error: { code: "VALIDATION_FAILED" } });

    ok(await user(1).socket.emitWithAck("room:leave", {}));
    ok(await user(0).socket.emitWithAck("room:leave", {}));
  });

  it("keeps a seat across a reconnect, then frees it after the grace period", async () => {
    const room = ok(await user(1).socket.emitWithAck("room:create", { maxPlayers: 2 }));
    ok(await user(2).socket.emitWithAck("room:join", { code: room.code }));
    await expect(
      user(0).socket.emitWithAck("room:join", { code: room.code }),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "ROOM_FULL" },
    });

    const away = next(user(1).socket, "room:state", (state) =>
      state.players.some((player) => player.username === names[2] && !player.connected),
    );
    user(2).socket.disconnect();
    await away;

    // Back within the grace period: the server resubscribes the new socket and resends state.
    const again = open(user(2).http);
    const resent = next(again, "room:state", (state) => state.code === room.code);
    await connected(again);
    expect((await resent).players.find((player) => player.username === names[2])?.connected).toBe(
      true,
    );

    // Gone for longer than the grace period: the seat is released.
    const released = next(user(1).socket, "room:state", (state) => state.players.length === 1);
    again.disconnect();
    expect((await released).players[0]?.isHost).toBe(true);
    ok(await user(1).socket.emitWithAck("room:leave", {}));
  });

  it("matches players into public rooms that start by themselves", async () => {
    const host = user(0);
    const guest = user(1);
    const first = ok(await host.socket.emitWithAck("room:quick", { language: "en" }));
    const second = ok(await guest.socket.emitWithAck("room:quick", { language: "en" }));
    expect(second.code).toBe(first.code);

    const listing = await fetch(`${server.baseUrl}${API_PREFIX}/races/public`);
    const body = (await listing.json()) as { data: { code: string; players: number }[] };
    expect(body.data.find((room) => room.code === first.code)?.players).toBe(2);

    const countdown = next(host.socket, "room:state", (state) => state.state === "COUNTDOWN");
    ok(await host.socket.emitWithAck("room:ready", { ready: true }));
    ok(await guest.socket.emitWithAck("room:ready", { ready: true }));
    await countdown;

    // Leaving during the countdown drops below two players: back to waiting, no race.
    const waiting = next(host.socket, "room:state", (state) => state.state === "WAITING");
    ok(await guest.socket.emitWithAck("room:leave", {}));
    expect((await waiting).players).toHaveLength(1);

    const cancelled = await prisma.competition.findFirstOrThrow({
      where: { roomCode: first.code },
    });
    ok(await host.socket.emitWithAck("room:leave", {}));
    const closed = await prisma.competition.findUniqueOrThrow({ where: { id: cancelled.id } });
    expect(closed).toMatchObject({ status: "CANCELLED", roomCode: null });
  });

  it("rate limits bursts of requests", async () => {
    const acks = await Promise.all(
      Array.from({ length: 8 }, () => user(0).socket.emitWithAck("room:leave", {})),
    );
    expect(acks.some((ack) => !ack.ok && ack.error.code === "RATE_LIMITED")).toBe(true);
  });
});
