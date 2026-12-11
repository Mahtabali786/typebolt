import { parseCookie } from "cookie";
import { decodeJwt } from "jose";
import type { ExtendedError, Socket } from "socket.io";

import { env } from "../config/env.js";
import { COOKIE_NAMES } from "../modules/auth/auth.cookies.js";
import { verifyAccessToken } from "../modules/auth/auth.tokens.js";
import type { AuthContext } from "../types/auth.js";

/** Per-connection data, set once during the handshake. */
export interface SocketData {
  /** Null for visitors: they may sync clocks but not join races. */
  auth: (AuthContext & { expiresAt: number }) | null;
}

function tokenFrom(socket: Socket): string | undefined {
  // Given by the page in the handshake (`auth.token`): the web app and this server may be
  // on different sites, where the access cookie is never sent (see /auth/socket-token).
  const given: unknown = (socket.handshake.auth as { token?: unknown } | undefined)?.token;
  if (typeof given === "string" && given.length > 0) return given;
  const header = socket.handshake.headers.authorization;
  if (header?.toLowerCase().startsWith("bearer ")) return header.slice(7);
  const cookies = socket.handshake.headers.cookie;
  return cookies ? parseCookie(cookies)[COOKIE_NAMES.access] : undefined;
}

/**
 * Handshake middleware. Browsers always send an Origin on the WebSocket/polling handshake,
 * so a foreign origin is refused (cross-site WebSocket hijacking). A valid access token
 * identifies the user; without one the connection is anonymous, and an invalid or expired
 * token fails the handshake so the client refreshes its session and reconnects.
 */
export async function authenticateSocket(
  socket: Socket,
  next: (error?: ExtendedError) => void,
): Promise<void> {
  const origin = socket.handshake.headers.origin;
  if (origin && !env.CORS_ORIGINS.includes(origin)) {
    next(new Error("FORBIDDEN_ORIGIN"));
    return;
  }
  const token = tokenFrom(socket);
  const data = socket.data as SocketData;
  if (!token) {
    data.auth = null;
    next();
    return;
  }
  try {
    const auth = await verifyAccessToken(token);
    const { exp } = decodeJwt(token);
    data.auth = { ...auth, expiresAt: (exp ?? 0) * 1000 };
    next();
  } catch {
    // The message is the error code the client reacts to (refresh, then reconnect).
    next(new Error("UNAUTHORIZED"));
  }
}
