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
/** While the server winds down before a restart: the latest it waits (its clock). */
let drainingUntil: number | null = null;
const drainingListeners = new Set<() => void>();

function setDraining(until: number | null): void {
  if (drainingUntil === until) return;
  drainingUntil = until;
  for (const listener of drainingListeners) listener();
}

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
      // Asked for on every (re)connect: the race server may be on another site than this
      // page (e.g. onrender.com beside vercel.app), where the access cookie is never sent,
      // so the token comes through this site's own /api proxy and rides in the handshake.
      auth: (send) => {
        fetchSocketToken()
          .then((token) => {
            send(token ? { token } : {});
          })
          .catch(() => {
            send({});
          });
      },
    });
    socket.on("session:ready", (session) => {
      signedIn = session.signedIn;
    });
    socket.on("disconnect", () => {
      signedIn = false;
    });
    // Recorded here, before any component subscribes: the server says it on connecting.
    socket.on("server:draining", ({ until }) => {
      setDraining(until);
    });
    // A fresh connection is a fresh server (or the same one, which says so again).
    socket.on("connect", () => {
      setDraining(null);
    });
  }
  return socket;
}

async function fetchSocketToken(): Promise<string | null> {
  const response = await fetch("/api/v1/auth/socket-token", {
    credentials: "same-origin",
    cache: "no-store",
  });
  if (!response.ok) return null;
  const body = (await response.json()) as { data?: { token?: unknown } };
  return typeof body.data?.token === "string" ? body.data.token : null;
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

/** Whether the server is winding down before a restart (see `server:draining`). */
export function serverDrainingUntil(): number | null {
  return drainingUntil;
}

export function onServerDraining(listener: () => void): () => void {
  drainingListeners.add(listener);
  return () => {
    drainingListeners.delete(listener);
  };
}
