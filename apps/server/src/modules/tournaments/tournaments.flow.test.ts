import { randomUUID } from "node:crypto";

import {
  SOCKET_PATH,
  tournamentSummarySchema,
  type ClientToServerEvents,
  type ServerToClientEvents,
  type TournamentMatchEvent,
} from "@typinglab/shared";
import { io as connect, type Socket } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { createApp } from "../../app.js";
import { env } from "../../config/env.js";
import { prisma } from "../../services/database.js";
import { createSocketServer, type SocketServer } from "../../sockets/index.js";
import { TestClient } from "../../test/client.js";
import { startTestServer, type TestServer } from "../../test/http.js";
import { TournamentRunner } from "./tournaments.runner.js";

type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

vi.setConfig({ testTimeout: 30_000 });

let server: TestServer;
let sockets: SocketServer;
const run = randomUUID().slice(0, 8);
const slug = `test-cup-${run}`;
const NAMES = ["ada", "ben", "cy"] as const;
type Name = (typeof NAMES)[number];
const emails = NAMES.map((name) => `tc${name}_${run}@example.test`);
const users = new Map<Name, { http: TestClient; username: string; socket: ClientSocket | null }>();
const summary = z.object({ data: tournamentSummarySchema });

function user(name: Name) {
  const found = users.get(name);
  if (!found) throw new Error(`missing ${name}`);
  return found;
}

beforeAll(async () => {
  server = await startTestServer(createApp());
  sockets = createSocketServer(server.server, {
    tournaments: false,
    timings: { countdownMs: 200, inactiveMs: 800, raceMsOverride: 1500, standingsIntervalMs: 100 },
  });
  for (const [index, name] of NAMES.entries()) {
    const http = await new TestClient(server.baseUrl).prime();
    const username = `tc${name}_${run}`;
    const response = await http.post("/auth/register", {
      email: emails[index],
      username,
      password: "correct horse battery",
    });
    expect(response.status).toBe(201);
    // Cy signs up but isn't online when it starts.
    let socket: ClientSocket | null = null;
    if (name !== "cy") {
      const cookie = [...http.jar].map(([key, value]) => `${key}=${value.value}`).join("; ");
      socket = connect(server.baseUrl, {
        path: SOCKET_PATH,
        transports: ["websocket"],
        extraHeaders: { origin: env.CORS_ORIGINS[0] ?? "", cookie },
        reconnection: false,
      });
      const open = socket;
      await new Promise<void>((resolve, reject) => {
        open.once("connect", resolve);
        open.once("connect_error", reject);
      });
    }
    users.set(name, { http, username, socket });
  }
  await prisma.tournament.create({
    data: {
      slug,
      name: "Test Cup · English",
      format: "SINGLE_ELIMINATION",
      status: "REGISTRATION",
      maxParticipants: 3,
      startsAt: new Date(Date.now() + 3_600_000),
      settings: { language: "en", wordCount: 10, rounds: [], nextRoundAt: null },
    },
  });
});

afterAll(async () => {
  for (const name of NAMES) user(name).socket?.disconnect();
  await sockets.close();
  const tournament = await prisma.tournament.findUnique({ where: { slug }, select: { id: true } });
  await prisma.competition.deleteMany({ where: { tournamentId: tournament?.id ?? "" } });
  await prisma.tournament.deleteMany({ where: { slug } });
  await prisma.user.deleteMany({ where: { email: { in: emails } } });
  await server.close();
});

describe("weekly tournament", () => {
  it("takes entries before the start, then runs the bracket with whoever is online", async () => {
    for (const name of NAMES) {
      const entered = await user(name).http.post(`/tournaments/${slug}/entry`);
      expect(entered.status).toBe(200);
      expect(summary.parse(await entered.json()).data.joined).toBe(true);
    }
    // A visitor can follow it, not enter it.
    const visitor = await new TestClient(server.baseUrl).prime();
    expect((await visitor.get(`/tournaments/${slug}`)).status).toBe(200);
    expect((await visitor.post(`/tournaments/${slug}/entry`)).status).toBe(401);

    await prisma.tournament.update({
      where: { slug },
      data: { startsAt: new Date(Date.now() - 1000) },
    });
    const runner = new TournamentRunner(sockets.race, 1_000_000);
    const next = (name: Name) =>
      new Promise<TournamentMatchEvent>((resolve) => {
        user(name).socket?.once("tournament:match", resolve);
      });
    const [adaMatch, benMatch] = [next("ada"), next("ben")];
    await runner.tick();
    const [ada, ben] = await Promise.all([adaMatch, benMatch]);
    // One match, the two who were online: Cy wasn't, so Cy is out.
    expect(ada.code).toBe(ben.code);
    const started = summary.parse(await (await visitor.get(`/tournaments/${slug}`)).json()).data;
    expect(started.status).toBe("IN_PROGRESS");
    expect(started.rounds[0]?.[0]?.players.map((player) => player.username).sort()).toEqual(
      [user("ada").username, user("ben").username].sort(),
    );
    const room = sockets.race.roomState(ada.code);
    expect(room?.tournament).toMatchObject({ slug, round: 1 });

    // Nobody types: the race ends without a winner, so the better seed goes through.
    let done = started;
    for (let attempt = 0; attempt < 40 && done.status !== "COMPLETED"; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      await runner.tick();
      done = summary.parse(await (await visitor.get(`/tournaments/${slug}`)).json()).data;
    }
    runner.stop();
    expect(done.status).toBe("COMPLETED");
    expect(done.champion?.seed).toBe(1);
    const cy = await prisma.tournamentParticipant.findFirst({
      where: { tournament: { slug }, user: { username: user("cy").username } },
    });
    expect(cy?.status).toBe("WITHDRAWN");
  });
});
