import type { Server as HttpServer } from "node:http";

import {
  SOCKET_PATH,
  type ClientToServerEvents,
  type ServerToClientEvents,
} from "@typinglab/shared";
import { Server, type Socket } from "socket.io";

import { env } from "../config/env.js";
import { registerRaceHandlers } from "../modules/race/race.handlers.js";
import { setRaceService } from "../modules/race/race.instance.js";
import { onCompetitionResult } from "../modules/race/race.results.js";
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
    // Progress is high-frequency and superseded by the next update: drop it under pressure.
    progress: (code, username, progress) =>
      io.to(roomChannel(code)).volatile.emit("race:progress", { username, progress }),
    join: (userId, code) => {
      io.in(userChannel(userId)).socketsJoin(roomChannel(code));
    },
    leave: (userId, code) => {
      io.in(userChannel(userId)).socketsLeave(roomChannel(code));
    },
    // This instance's sockets; a multi-instance setup would track presence in Redis instead.
    socketsOf: (userId) => [...(io.sockets.adapter.rooms.get(userChannel(userId)) ?? [])],
  };
}

export interface SocketServerOptions {
  timings?: Partial<RaceTimings>;
  /** Interval of the idle-room sweep. */
  sweepMs?: number;
}

export interface SocketServer {
  io: AppServer;
  race: RaceService;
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

  const race = new RaceService(createBroadcaster(io), { ...DEFAULT_TIMINGS, ...options.timings });
  setRaceService(race);
  onCompetitionResult((result) => race.recordResult(result));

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
    registerRaceHandlers(socket, race);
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
    close: async () => {
      clearInterval(sweep);
      await race.shutdown();
      onCompetitionResult(null);
      setRaceService(null);
      await io.close();
    },
  };
}
