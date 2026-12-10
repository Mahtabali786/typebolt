import {
  SOCKET_PATH,
  type ClientToServerEvents,
  type ServerToClientEvents,
} from "@typinglab/shared";
import { io, type Socket } from "socket.io-client";

import { publicEnv } from "./env";

export type AppSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let socket: AppSocket | undefined;
let signedIn = false;

/**
 * One shared connection per tab, created lazily and connected on demand. The server reads
 * the session from the HTTP-only access cookie during the handshake, so a connection made
 * before signing in stays anonymous until it reconnects (see `reconnectSocket`).
 */
export function getSocket(): AppSocket {
  if (!socket) {
    socket = io(publicEnv.NEXT_PUBLIC_SOCKET_URL, {
      path: SOCKET_PATH,
      autoConnect: false,
      withCredentials: true,
      transports: ["websocket", "polling"],
    });
    socket.on("session:ready", (session) => {
      signedIn = session.signedIn;
    });
    socket.on("disconnect", () => {
      signedIn = false;
    });
  }
  return socket;
}

/** Whether the current connection was authenticated by the server. */
export function isSocketSignedIn(): boolean {
  return Boolean(socket?.connected) && signedIn;
}

/**
 * Resolves once the shared socket is connected and signed in (e.g. right after a guest
 * session starts); rejects after `timeoutMs`.
 */
export function whenSocketSignedIn(current: AppSocket, timeoutMs = 8000): Promise<void> {
  if (isSocketSignedIn()) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      current.off("session:ready", onReady);
      reject(new Error("Couldn't connect to the race server"));
    }, timeoutMs);
    const onReady = ({ signedIn: ready }: { signedIn: boolean }) => {
      if (!ready) return;
      clearTimeout(timer);
      current.off("session:ready", onReady);
      resolve();
    };
    current.on("session:ready", onReady);
  });
}

/** Opens a fresh connection, e.g. after signing in or renewing the access cookie. */
export function reconnectSocket(): void {
  const current = getSocket();
  current.disconnect();
  current.connect();
}
