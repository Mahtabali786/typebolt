import { randomUUID } from "node:crypto";

import {
  buildTest,
  onlinePlayersSchema,
  sessionUserSchema,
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
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { createApp } from "../../app.js";
import { env } from "../../config/env.js";
import { prisma } from "../../services/database.js";
import { createSocketServer, type SocketServer } from "../../sockets/index.js";
import { TestClient } from "../../test/client.js";
import { startTestServer, type TestServer } from "../../test/http.js";

type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;
type ServerEvent = keyof ServerToClientEvents;
type Payload<E extends ServerEvent> = Parameters<ServerToClientEvents[E]>[0];

/**
 * Room starts (by the host, when full, Quick Join's join window), removing inactive racers,
 * who's online, and guest racers. Its own socket server, with short timings.
 */
vi.setConfig({ testTimeout: 20_000 });

const COUNTDOWN_MS = 300;
const QUICK_WINDOW_MS = 900;
const INACTIVE_MS = 1200;
const BOT_FILL_MS = 500;

let server: TestServer;
let sockets: SocketServer;
const run = randomUUID().slice(0, 8);
const NAMES = ["host", "bob", "ann", "kim"] as const;
type Name = (typeof NAMES)[number];
const emails = NAMES.map((name) => `rr${name}_${run}@example.test`);
const users = new Map<Name, { http: TestClient; socket: ClientSocket; username: string }>();
const opened: ClientSocket[] = [];
const guestIds: string[] = [];

function user(name: Name) {
  const found = users.get(name);
  if (!found) throw new Error(`missing user ${name}`);
  return found;
}

function open(client: TestClient): ClientSocket {
  const cookie = [...client.jar].map(([name, value]) => `${name}=${value.value}`).join("; ");
  const socket: ClientSocket = connect(server.baseUrl, {
    path: SOCKET_PATH,
    transports: ["websocket"],
    extraHeaders: { origin: env.CORS_ORIGINS[0] ?? "", cookie },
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

function play(assignment: RaceAssignment): EngineEvent[] {
  const engine = new TypingEngine(buildTest(assignment.setup, assignment.seed).engine);
  let at = 1000;
  let index = 0;
  while (engine.status !== "finished") {
    const snapshot = engine.snapshot(at);
    const word = snapshot.words[snapshot.cursor.word];
    if (!word) break;
    engine.insert(word.chars[snapshot.cursor.char]?.char ?? word.separator, at);
    at += 110 + (index++ % 5) * 7;
  }
  return [...engine.events];
}

const leaveAll = async () => {
  for (const name of NAMES) await user(name).socket.emitWithAck("room:leave", {});
};

beforeAll(async () => {
  server = await startTestServer(createApp());
  sockets = createSocketServer(server.server, {
    timings: {
      countdownMs: COUNTDOWN_MS,
      quickJoinWindowMs: QUICK_WINDOW_MS,
      inactiveMs: INACTIVE_MS,
      botFillMs: BOT_FILL_MS,
      botGapMs: [40, 80],
      botCountOverride: 4,
      knockoutEveryMs: 400,
      lobbyReconnectMs: 400,
      standingsIntervalMs: 100,
      lateJoinCutoffMs: 100,
      raceMsOverride: 8000,
    },
  });
  for (const [index, name] of NAMES.entries()) {
    const http = await new TestClient(server.baseUrl).prime();
    const username = `rr${name}_${run}`;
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
  const where = { OR: [{ email: { in: emails } }, { id: { in: guestIds } }] };
  const competitions = await prisma.competition.findMany({
    where: { participants: { some: { user: where } } },
    select: { id: true },
  });
  await prisma.user.deleteMany({ where });
  await prisma.competition.deleteMany({ where: { id: { in: competitions.map((row) => row.id) } } });
  await server.close();
});

describe("how rooms start", () => {
  it("waits for the host in a room the host starts, and refuses anyone else", async () => {
    const room = ok(
      await user("host").socket.emitWithAck("room:create", {
        maxPlayers: 3,
        startMode: "host",
        settings: { wordCount: 10 },
      }),
    );
    expect(room.startMode).toBe("host");
    const early = await user("host").socket.emitWithAck("room:start", {});
    expect(early).toMatchObject({ ok: false, error: { code: "INVALID_STATE" } });

    const joined = ok(await user("bob").socket.emitWithAck("room:join", { code: room.code }));
    expect(joined.state).toBe("WAITING");
    const notHost = await user("bob").socket.emitWithAck("room:start", {});
    expect(notHost).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });

    const started = ok(await user("host").socket.emitWithAck("room:start", {}));
    expect(started.state).toBe("COUNTDOWN");
    expect((started.startsAt ?? 0) - (started.countdownStartedAt ?? 0)).toBe(COUNTDOWN_MS);
    await leaveAll();
  });

  it("starts a host's room by itself once it's full", async () => {
    const room = ok(
      await user("host").socket.emitWithAck("room:create", {
        maxPlayers: 2,
        startMode: "host",
        settings: { wordCount: 10 },
      }),
    );
    const joined = ok(await user("bob").socket.emitWithAck("room:join", { code: room.code }));
    expect(joined.state).toBe("COUNTDOWN");
    await leaveAll();
  });

  it("gives Quick Join rooms a longer window for others to join", async () => {
    const first = ok(await user("ann").socket.emitWithAck("room:quick", { language: "ur" }));
    expect(first.startMode).toBe("auto");
    const second = ok(await user("kim").socket.emitWithAck("room:quick", { language: "ur" }));
    expect(second.code).toBe(first.code);
    expect(second.state).toBe("COUNTDOWN");
    expect((second.startsAt ?? 0) - (second.countdownStartedAt ?? 0)).toBe(QUICK_WINDOW_MS);
    await leaveAll();
  });
});

describe("bots and ghosts", () => {
  it("fills a quiet Quick Join with labelled bots that race, and never stores them", async () => {
    const { socket } = user("ann");
    const seen: { latest: RoomState | null } = { latest: null };
    socket.on("room:state", (state) => {
      seen.latest = state;
    });
    const alone = ok(await socket.emitWithAck("room:quick", { language: "de" }));
    expect(alone.players).toHaveLength(1);
    const filled = await next(socket, "room:state", (room) =>
      room.players.some((player) => player.virtual !== null),
    );
    // The first bot starts the countdown; the rest (1 to 6 in all) drop in one by one.
    expect(filled.players.filter((player) => player.virtual)).toHaveLength(1);
    const full =
      (seen.latest?.players ?? []).filter((player) => player.virtual).length === 4
        ? seen.latest
        : await next(
            socket,
            "room:state",
            (room) => room.players.filter((player) => player.virtual).length === 4,
          );
    expect(full?.state).toBe("COUNTDOWN");
    const bots = (full?.players ?? []).filter((player) => player.virtual);
    expect(bots).toHaveLength(4);
    expect(new Set(bots.map((bot) => bot.username)).size).toBe(bots.length);
    for (const bot of bots) {
      expect(bot.virtual?.kind).toBe("bot");
      expect(bot.virtual?.label).toMatch(/^Bot · \d+ wpm$/);
      expect(bot.ready && bot.connected && !bot.isHost).toBe(true);
    }
    // The usual countdown starts at once, and people can still join during it.
    expect(filled.state).toBe("COUNTDOWN");
    expect((filled.startsAt ?? 0) - (filled.countdownStartedAt ?? 0)).toBe(QUICK_WINDOW_MS);

    // Bots move once the race is on.
    const moving = await next(socket, "race:standings", (event) =>
      event.players.some((player) => player.username.startsWith("bot_") && player.progress > 0),
    );
    expect(moving.code).toBe(filled.code);

    // With the only person gone, the bots don't race on their own.
    await socket.emitWithAck("room:leave", {});
    const stored = await prisma.competitionParticipant.findMany({
      where: { competitionId: filled.competitionId },
      select: { userId: true },
    });
    expect(stored.length).toBe(1);
  });

  it("starts a ghost race at once, closed to everyone else", async () => {
    const room = ok(await user("ann").socket.emitWithAck("room:ghost", { language: "en" }));
    expect(room.practice).toBe(true);
    expect(room.state).toBe("COUNTDOWN");
    expect(room.players.filter((player) => player.virtual).length).toBeGreaterThanOrEqual(2);
    expect(room.players.filter((player) => !player.virtual)).toHaveLength(1);
    const intruder = await user("kim").socket.emitWithAck("room:join", { code: room.code });
    expect(intruder).toMatchObject({ ok: false });
    await leaveAll();
  });
});

describe("inactive racers and who's online", () => {
  it("removes a racer who types nothing, tells them, and lists everyone's status", async () => {
    const room = ok(
      await user("host").socket.emitWithAck("room:create", {
        maxPlayers: 2,
        settings: { wordCount: 25, timeLimitSeconds: 60 },
      }),
    );
    const assignment = next(user("host").socket, "race:assignment");
    const racing = next(user("host").socket, "room:state", stateIs("IN_PROGRESS"));
    const removed = next(user("bob").socket, "room:removed", () => true, 10_000);
    ok(await user("bob").socket.emitWithAck("room:join", { code: room.code }));
    const events = play(await assignment);
    await racing;

    const online = onlinePlayersSchema.parse(
      ((await (await user("ann").http.get("/races/online")).json()) as { data: unknown }).data,
    );
    const status = (name: Name) =>
      online.players.find((player) => player.username === user(name).username)?.status;
    expect(status("host")).toBe("racing");
    expect(status("bob")).toBe("racing");
    expect(status("ann")).toBe("lobby");
    expect(online.total).toBeGreaterThanOrEqual(4);

    // The host keeps typing (one key at a time, at a human pace); Bob never does.
    let from = 0;
    const state = { gone: false };
    void removed.then(() => {
      state.gone = true;
    });
    while (!state.gone && from < events.length) {
      await new Promise((resolve) => setTimeout(resolve, 150));
      from = ok(
        await user("host").socket.emitWithAck("race:progress", {
          from,
          events: events.slice(from, from + 1),
        }),
      ).received;
    }
    expect(await removed).toEqual({ code: room.code, reason: "inactive" });
    // The host is still racing: they typed. (Checked at once: idle, they'd be next.)
    const after = onlinePlayersSchema.parse(
      ((await (await user("ann").http.get("/races/online")).json()) as { data: unknown }).data,
    );
    expect(after.players.find((p) => p.username === user("host").username)?.status).toBe("racing");
    expect(after.players.find((p) => p.username === user("bob").username)?.status).toBe("lobby");
    await leaveAll();
  });
});

describe("guest racers", () => {
  it("starts a guest session, races, is kept out of ranked play, and keeps it on sign-up", async () => {
    const http = await new TestClient(server.baseUrl).prime();
    const started = await http.post("/auth/guest", {});
    expect(started.status).toBe(201);
    const session = z
      .object({ data: z.object({ user: sessionUserSchema }) })
      .parse(await started.json()).data.user;
    guestIds.push(session.id);
    expect(session.isGuest).toBe(true);
    expect(session.username).toMatch(/^g_[a-z]+_\d{4}$/);

    // Signed in now: a second guest session is refused.
    expect((await http.post("/auth/guest", {})).status).toBe(409);

    const socket = open(http);
    await connected(socket);
    const room = ok(await socket.emitWithAck("room:quick", { language: "en" }));
    expect(room.players.find((player) => player.guest)?.displayName).toBe(session.displayName);
    const ranked = await socket.emitWithAck("queue:join", { language: "en" });
    expect(ranked).toMatchObject({ ok: false });
    await socket.emitWithAck("room:leave", {});

    const contest = await http.post("/contests", { language: "en" });
    expect(contest.status).toBe(403);

    // Registering while a guest turns the same account into a full one.
    const username = `claimed_${run}`.slice(0, 24);
    const claimed = await http.post("/auth/register", {
      email: `claimed_${run}@example.test`,
      username,
      password: "correct horse battery",
    });
    expect(claimed.status).toBe(201);
    const account = z
      .object({ data: z.object({ user: sessionUserSchema }) })
      .parse(await claimed.json()).data.user;
    expect(account.id).toBe(session.id);
    expect(account.isGuest).toBe(false);
    expect(account.username).toBe(username);
  });
});

describe("reactions and colourways", () => {
  it("passes a reaction to everyone in the room, and refuses anything else", async () => {
    await leaveAll();
    const room = ok(
      await user("ann").socket.emitWithAck("room:create", {
        startMode: "host",
        settings: { wordCount: 10 },
      }),
    );
    ok(await user("bob").socket.emitWithAck("room:join", { code: room.code }));
    const seen = next(user("bob").socket, "room:emote");
    ok(await user("ann").socket.emitWithAck("room:emote", { emote: "🔥" }));
    expect(await seen).toMatchObject({
      code: room.code,
      username: user("ann").username,
      emote: "🔥",
    });

    const odd = await user("ann").socket.emitWithAck("room:emote", {
      emote: "free text",
    } as never);
    expect(odd).toMatchObject({ ok: false, error: { code: "VALIDATION_FAILED" } });
    const outside = await user("kim").socket.emitWithAck("room:emote", { emote: "👋" });
    expect(outside).toMatchObject({ ok: false });
    await leaveAll();
  });

  it("shows a colourway only once it's earned", async () => {
    const ann = await prisma.user.findFirstOrThrow({
      where: { username: user("ann").username },
      select: { id: true },
    });
    // Ann picks Gold without a single win: everyone sees her classic colours.
    await prisma.userSettings.upsert({
      where: { userId: ann.id },
      create: { userId: ann.id, display: { raceSkin: "gold" } },
      update: { display: { raceSkin: "gold" } },
    });
    const unlocks = await user("ann").http.get("/races/unlocks");
    expect(unlocks.status).toBe(200);
    const stats = z
      .object({ data: z.object({ races: z.number(), wins: z.number(), bestWpm: z.number() }) })
      .parse(await unlocks.json()).data;
    expect(stats.wins).toBe(0);
    const room = ok(
      await user("ann").socket.emitWithAck("room:create", { settings: { wordCount: 10 } }),
    );
    expect(room.players.find((player) => player.username === user("ann").username)?.skin).toBe(
      "classic",
    );
    await leaveAll();
  });
});

describe("watching, invites and party rules", () => {
  // Several room requests per test: stay inside the per-socket rate limits.
  beforeEach(async () => {
    await new Promise((resolve) => setTimeout(resolve, 800));
  });

  it("lets a visitor without an account watch a race, read-only", async () => {
    await leaveAll();
    const room = ok(
      await user("ann").socket.emitWithAck("room:create", {
        startMode: "host",
        settings: { wordCount: 10, mode: "sudden-death" },
      }),
    );
    expect(room.settings.mode).toBe("sudden-death");
    const visitor: ClientSocket = connect(server.baseUrl, {
      path: SOCKET_PATH,
      transports: ["websocket"],
      extraHeaders: { origin: env.CORS_ORIGINS[0] ?? "" },
      reconnection: false,
    });
    opened.push(visitor);
    await connected(visitor);
    const watched = ok(await visitor.emitWithAck("room:watch", { code: room.code }));
    expect(watched.code).toBe(room.code);
    // Updates follow: bob joining shows up for the watcher.
    const update = next(visitor, "room:state", (state) => state.players.length === 2);
    ok(await user("bob").socket.emitWithAck("room:join", { code: room.code }));
    await update;
    // Watching isn't playing.
    const emote = await visitor.emitWithAck("room:emote", { emote: "👋" });
    expect(emote).toMatchObject({ ok: false });
    const missing = await visitor.emitWithAck("room:watch", { code: "ZZZZZZ" });
    expect(missing).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    ok(await visitor.emitWithAck("room:unwatch", { code: room.code }));
    visitor.disconnect();
    await leaveAll();
  });

  it("finds a ranked race for a party, together and against someone else", async () => {
    await leaveAll();
    const room = ok(
      await user("ann").socket.emitWithAck("room:create", {
        startMode: "host",
        settings: { wordCount: 10 },
      }),
    );
    ok(await user("kim").socket.emitWithAck("room:join", { code: room.code }));
    // Only the host starts it.
    const notHost = await user("kim").socket.emitWithAck("queue:party", {});
    expect(notHost).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });

    const kimSees = next(user("kim").socket, "queue:status", (status) => status.party.length > 0);
    const status = ok(await user("ann").socket.emitWithAck("queue:party", {}));
    expect(status.party).toHaveLength(2);
    expect((await kimSees).party).toEqual(status.party);

    // Another player searches alone: all three land in the same ranked race.
    const matched = (name: Name) => next(user(name).socket, "queue:matched");
    const [annMatch, kimMatch, bobMatch] = [matched("ann"), matched("kim"), matched("host")];
    ok(await user("host").socket.emitWithAck("queue:join", { language: "en" }));
    const codes = await Promise.all([annMatch, kimMatch, bobMatch]);
    expect(new Set(codes.map((match) => match.code)).size).toBe(1);
    const race = sockets.race.roomState(codes[0].code);
    expect(race?.visibility).toBe("MATCH");
    expect(race?.players.map((player) => player.username).sort()).toEqual(
      [user("ann").username, user("host").username, user("kim").username].sort(),
    );
    await leaveAll();
  });

  it("stops a party's search for everyone when one of them cancels", async () => {
    await leaveAll();
    const room = ok(
      await user("ann").socket.emitWithAck("room:create", {
        startMode: "host",
        settings: { wordCount: 10 },
      }),
    );
    ok(await user("kim").socket.emitWithAck("room:join", { code: room.code }));
    ok(await user("ann").socket.emitWithAck("queue:party", {}));
    const annEnded = next(user("ann").socket, "queue:ended");
    ok(await user("kim").socket.emitWithAck("queue:leave", {}));
    expect(await annEnded).toMatchObject({ reason: "cancelled" });
    // Still together in their room.
    expect(sockets.race.roomState(room.code)?.players).toHaveLength(2);
    await leaveAll();
  });

  it("knocks out the racer furthest behind on a beat, until one is left", async () => {
    await leaveAll();
    const room = ok(
      await user("ann").socket.emitWithAck("room:create", {
        startMode: "host",
        settings: { wordCount: 10, mode: "knockout" },
      }),
    );
    ok(await user("kim").socket.emitWithAck("room:join", { code: room.code }));
    ok(await user("bob").socket.emitWithAck("room:join", { code: room.code }));
    const outs = (state: RoomState) => state.players.filter((player) => player.out).length;
    const first = next(user("ann").socket, "room:state", (state) => outs(state) === 1);
    const second = next(user("ann").socket, "room:state", (state) => outs(state) === 2);
    ok(await user("ann").socket.emitWithAck("room:start", {}));
    await first;
    // One is left: nobody more is knocked out.
    const last = await second;
    expect(last.state).toBe("IN_PROGRESS");
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(outs(sockets.race.roomState(room.code) ?? last)).toBe(2);
    await leaveAll();
  });

  it("invites an online friend, and nobody else", async () => {
    await leaveAll();
    const [ann, kim] = await Promise.all(
      (["ann", "kim"] as const).map((name) =>
        prisma.user.findFirstOrThrow({
          where: { username: user(name).username },
          select: { id: true },
        }),
      ),
    );
    if (!ann || !kim) throw new Error("missing users");
    const [low, high] = [ann.id, kim.id].sort();
    await prisma.friendship.upsert({
      where: { userLowId_userHighId: { userLowId: low ?? "", userHighId: high ?? "" } },
      create: {
        userLowId: low ?? "",
        userHighId: high ?? "",
        requesterId: ann.id,
        status: "ACCEPTED",
        respondedAt: new Date(),
      },
      update: { status: "ACCEPTED" },
    });
    const friends = ok(await user("ann").socket.emitWithAck("friends:online", {}));
    expect(friends.map((friend) => friend.username)).toEqual([user("kim").username]);

    const room = ok(
      await user("ann").socket.emitWithAck("room:create", { settings: { wordCount: 10 } }),
    );
    const invited = next(user("kim").socket, "room:invited");
    ok(await user("ann").socket.emitWithAck("room:invite", { username: user("kim").username }));
    expect(await invited).toMatchObject({
      code: room.code,
      from: { username: user("ann").username },
    });
    // Bob isn't her friend.
    const stranger = await user("ann").socket.emitWithAck("room:invite", {
      username: user("bob").username,
    });
    expect(stranger).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
    // Kim sees which room Ann is in.
    const seen = ok(await user("kim").socket.emitWithAck("friends:online", {}));
    expect(seen.find((friend) => friend.username === user("ann").username)?.room).toBe(room.code);
    await leaveAll();
  });
});

// Last: it leaves this test server winding down.
describe("winding down for a restart", () => {
  it("cancels rooms that haven't started, refuses new races, and lets a race run on", async () => {
    await leaveAll();
    // A race under way (host and bob), and a room still waiting (ann).
    const racing = ok(
      await user("host").socket.emitWithAck("room:create", {
        maxPlayers: 2,
        startMode: "host",
        settings: { wordCount: 10 },
      }),
    );
    ok(await user("bob").socket.emitWithAck("room:join", { code: racing.code }));
    const started = next(user("host").socket, "room:state", stateIs("IN_PROGRESS"));
    const waiting = ok(
      await user("ann").socket.emitWithAck("room:create", { settings: { wordCount: 10 } }),
    );
    await started;

    const told = next(user("kim").socket, "server:draining");
    const cancelled = next(user("ann").socket, "room:state", stateIs("CANCELLED"));
    const drained = sockets.drain(800);
    expect((await told).until).toBeGreaterThan(Date.now());
    const closed = await cancelled;
    expect(closed.code).toBe(waiting.code);
    expect(closed.reason).toMatch(/updating/);

    const refused = await user("kim").socket.emitWithAck("room:quick", { language: "en" });
    expect(refused).toMatchObject({ ok: false, error: { code: "UNAVAILABLE" } });
    const search = await user("kim").socket.emitWithAck("queue:join", { language: "en" });
    expect(search).toMatchObject({ ok: false, error: { code: "UNAVAILABLE" } });

    // The race under way isn't cut short: the wait simply runs out.
    await drained;
    expect(sockets.race.roomState(racing.code)?.state).toBe("IN_PROGRESS");
  });
});
