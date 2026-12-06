import {
  SOCKET_PATH,
  type ClientToServerEvents,
  type ServerToClientEvents,
} from "@typinglab/shared";
import { io, type Socket } from "socket.io-client";

import { publicEnv } from "./env";

export type AppSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let socket: AppSocket | undefined;

/** One shared connection per tab, created lazily and connected on demand. */
export function getSocket(): AppSocket {
  socket ??= io(publicEnv.NEXT_PUBLIC_SOCKET_URL, {
    path: SOCKET_PATH,
    autoConnect: false,
    withCredentials: true,
    transports: ["websocket", "polling"],
  });
  return socket;
}
