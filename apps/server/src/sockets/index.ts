import type { Server as HttpServer } from "node:http";

import {
  SOCKET_PATH,
  type ClientToServerEvents,
  type ServerToClientEvents,
} from "@typinglab/shared";
import { Server, type Socket } from "socket.io";

import { env } from "../config/env.js";
import { TournamentRunner } from "../modules/tournaments/tournaments.runner.js";
import { registerRaceHandlers, registerWatchHandlers } from "../modules/race/race.handlers.js";
import { setRaceService } from "../modules/race/race.instance.js";
import {
  MatchmakingService,
  type MatchmakingOptions,
  type QueueBroadcaster,
} from "../modules/race/race.matchmaking.js";
import {
  onCompetitionResult,
  onCompetitionSubmission,
  onRankedCheck,
} from "../modules/race/race.results.js";
import {
  DEFAULT_TIMINGS,
  RaceService,
  type RaceBroadcaster,
  type RaceTimings,
} from "../modules/race/race.service.js";
import { logger } from "../utils/logger.js";
import { authenticateSocket, type SocketData } from "./auth.js";
import { registerTimeSyncHandler } from "./time-sync.handler.js";

export type AppServer = Server<ClientToServerEvents, ServerToClientEvents, object, SocketData>;
export type AppSocket = Socket<ClientToServerEvents, ServerToClientEvents, object, SocketData>;

const userChannel = (userId: string) => `user:${userId}`;
const roomChannel = (code: string) => `race:${code}`;

/** Room broadcasts go to a room channel; private messages to a per-user channel (all tabs). */
function createBroadcaster(io: AppServer): RaceBroadcaster {
  return {
    state: (state) => io.to(roomChannel(state.code)).emit("room:state", state),
    assignment: (userId, assignment) =>
      io.to(userChannel(userId)).emit("race:assignment", assignment),
    // Standings are superseded by the next beat: drop them under backpressure.
    standings: (event) => io.to(roomChannel(event.code)).volatile.emit("race:standings", event),
    join: (userId, code) => {
      io.in(userChannel(userId)).socketsJoin(roomChannel(code));
    },
    leave: (userId, code) => {
      io.in(userChannel(userId)).socketsLeave(roomChannel(code));
    },
    // This instance's sockets; a multi-instance setup would track presence in Redis instead.
    socketsOf: (userId) => [...(io.sockets.adapter.rooms.get(userChannel(userId)) ?? [])],
    // Every signed-in socket joins its user channel: count the channels, not the tabs.
    online: () => {
      let users = 0;
      for (const name of io.sockets.adapter.rooms.keys()) if (name.startsWith("user:")) users++;
      return users;
    },
    onlineUsers: () =>
      [...io.sockets.adapter.rooms.keys()]
        .filter((name) => name.startsWith("user:"))
        .map((name) => name.slice("user:".length)),
    removed: (userId, code, reason) => {
      io.to(userChannel(userId)).emit("room:removed", { code, reason });
    },
    draining: (until) => io.emit("server:draining", { until }),
    invited: (userId, event) => io.to(userChannel(userId)).emit("room:invited", event),
    tournamentMatch: (userId, event) => io.to(userChannel(userId)).emit("tournament:match", event),
    // Reactions are of the moment: drop them under backpressure.
    emote: (event) => io.to(roomChannel(event.code)).volatile.emit("room:emote", event),
  };
}

function createQueueBroadcaster(io: AppServer): QueueBroadcaster {
  return {
    status: (userId, status) => io.to(userChannel(userId)).volatile.emit("queue:status", status),
    matched: (userId, code) => io.to(userChannel(userId)).emit("queue:matched", { code }),
    ended: (userId, reason) => io.to(userChannel(userId)).emit("queue:ended", { reason }),
  };
}

export interface SocketServerOptions {
  timings?: Partial<RaceTimings>;
  matchmaking?: MatchmakingOptions;
  /** Tests only: the server clock used for race timing checks. */
  now?: () => number;
  /** Interval of the idle-room sweep. */
  sweepMs?: number;
  /** Run the weekly tournament (default: everywhere but tests). */
  tournaments?: boolean;
}

export interface SocketServer {
  io: AppServer;
  race: RaceService;
  matchmaking: MatchmakingService;
  /**
   * Before a restart: refuse new races and searches, and let races under way finish (up to
   * `maxMs`). Resolves when none are left running.
   */
  drain: (maxMs: number) => Promise<void>;
  close: () => Promise<void>;
}

/** Socket.IO on the existing HTTP server: authentication, clock sync and race rooms. */
export function createSocketServer(
  httpServer: HttpServer,
  options: SocketServerOptions = {},
): SocketServer {
  const io: AppServer = new Server(httpServer, {
    path: SOCKET_PATH,
    cors: { origin: env.CORS_ORIGINS, credentials: true },
    // Heartbeats: the server pings every 10 s and drops a client silent for 5 s more.
    pingInterval: 10_000,
    pingTimeout: 5_000,
    // Small payloads only; the largest is a room snapshot.
    maxHttpBufferSize: 32_000,
    // Lets a briefly disconnected racer resume with the same socket state.
    connectionStateRecovery: { maxDisconnectionDuration: 15_000 },
  });

  const now = options.now ?? Date.now;
  const broadcaster = createBroadcaster(io);
  const race = new RaceService(broadcaster, { ...DEFAULT_TIMINGS, ...options.timings }, now);
  const matchmaking = new MatchmakingService(
    race,
    createQueueBroadcaster(io),
    options.matchmaking,
    now,
  );
  setRaceService(race);
  // Off in tests unless asked for: a test server would run the real weekly tournament.
  const tournaments =
    (options.tournaments ?? env.NODE_ENV !== "test") ? new TournamentRunner(race) : null;
  onCompetitionResult((result) => race.recordResult(result));
  onCompetitionSubmission((check) => race.checkSubmission(check));
  onRankedCheck((attemptId) => race.isRankedAttempt(attemptId));

  io.use((socket, next) => {
    void authenticateSocket(socket, next);
  });

  io.on("connection", (socket) => {
    const { auth } = socket.data;
    logger.debug("Socket connected", { id: socket.id, recovered: socket.recovered });
    if (auth) {
      void socket.join(userChannel(auth.userId));
      // Access tokens are short-lived: end the connection when this one expires, so the
      // client refreshes its session and reconnects with a fresh token.
      const expire = setTimeout(
        () => {
          socket.emit("session:expired");
          socket.disconnect(true);
        },
        Math.max(0, auth.expiresAt - Date.now()),
      );
      expire.unref();
      socket.on("disconnect", () => {
        clearTimeout(expire);
      });
    }
    registerTimeSyncHandler(socket);
    registerWatchHandlers(socket, race, roomChannel);
    // Connected while the server winds down: say so at once.
    if (race.drainingUntil !== null) {
      socket.emit("server:draining", { until: race.drainingUntil });
    }
    registerRaceHandlers(
      socket,
      race,
      matchmaking,
      (userId) => broadcaster.socketsOf(userId).length > 0,
    );
    socket.emit("session:ready", {
      socketId: socket.id,
      serverTime: Date.now(),
      signedIn: auth !== null,
    });
    socket.on("disconnect", (reason) => {
      logger.debug("Socket disconnected", { id: socket.id, reason });
    });
  });

  const sweep = setInterval(() => {
    race.sweep().catch((error: unknown) => {
      logger.error("Race sweep failed", { error: String(error) });
    });
  }, options.sweepMs ?? 30_000);
  sweep.unref();

  return {
    io,
    race,
    matchmaking,
    drain: async (maxMs) => {
      tournaments?.stop();
      await matchmaking.shutdown();
      await race.drain(maxMs);
    },
    close: async () => {
      tournaments?.stop();
      clearInterval(sweep);
      await matchmaking.shutdown();
      await race.shutdown();
      onCompetitionResult(null);
      onCompetitionSubmission(null);
      onRankedCheck(null);
      setRaceService(null);
      await io.close();
    },
  };
}
