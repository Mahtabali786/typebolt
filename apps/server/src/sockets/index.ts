import type { Server as HttpServer } from "node:http";

import {
  SOCKET_PATH,
  type ClientToServerEvents,
  type ServerToClientEvents,
} from "@typinglab/shared";
import { Server, type Socket } from "socket.io";

import { env } from "../config/env.js";
import { logger } from "../utils/logger.js";
import { registerTimeSyncHandler } from "./time-sync.handler.js";

export type AppServer = Server<ClientToServerEvents, ServerToClientEvents>;
export type AppSocket = Socket<ClientToServerEvents, ServerToClientEvents>;

export function createSocketServer(httpServer: HttpServer): AppServer {
  const io: AppServer = new Server(httpServer, {
    path: SOCKET_PATH,
    cors: { origin: env.CORS_ORIGINS, credentials: true },
    // Lets a briefly disconnected racer resume with the same socket state.
    connectionStateRecovery: { maxDisconnectionDuration: 15_000 },
  });

  io.on("connection", (socket) => {
    logger.debug("Socket connected", { id: socket.id, recovered: socket.recovered });
    registerTimeSyncHandler(socket);
    socket.emit("session:ready", { socketId: socket.id, serverTime: Date.now() });
    socket.on("disconnect", (reason) => {
      logger.debug("Socket disconnected", { id: socket.id, reason });
    });
  });

  return io;
}
