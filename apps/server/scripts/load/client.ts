import { API_PREFIX, CSRF_HEADER, SOCKET_PATH } from "@typinglab/shared";
import type { ClientToServerEvents, ServerToClientEvents } from "@typinglab/shared";
import { parseSetCookie } from "cookie";
import { io, type Socket } from "socket.io-client";

export type LoadSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

/**
 * A minimal browser stand-in for the load harness: a cookie jar, the CSRF header, and a
 * Socket.IO connection carrying the session cookie, as the web app's client does.
 */
export class HttpClient {
  private readonly jar = new Map<string, string>();

  constructor(
    readonly baseUrl: string,
    readonly origin: string,
  ) {}

  cookieHeader(): string {
    return [...this.jar].map(([name, value]) => `${name}=${value}`).join("; ");
  }

  async request(method: string, path: string, json?: unknown): Promise<Response> {
    const headers: Record<string, string> = { origin: this.origin };
    if (this.jar.size > 0) headers.cookie = this.cookieHeader();
    const csrf = [...this.jar].find(([name]) => name.endsWith("tl_csrf"))?.[1];
    if (csrf && method !== "GET") headers[CSRF_HEADER] = csrf;
    if (json !== undefined) headers["content-type"] = "application/json";
    const response = await fetch(`${this.baseUrl}${API_PREFIX}${path}`, {
      method,
      headers,
      ...(json !== undefined && { body: JSON.stringify(json) }),
    });
    for (const header of response.headers.getSetCookie()) {
      const cookie = parseSetCookie(header);
      if (cookie.value) this.jar.set(cookie.name, cookie.value);
      else this.jar.delete(cookie.name);
    }
    return response;
  }

  /** Connects a socket with this client's session, like a signed-in browser tab. */
  socket(reconnection = true): LoadSocket {
    return io(this.baseUrl, {
      path: SOCKET_PATH,
      transports: ["websocket"],
      extraHeaders: { origin: this.origin, cookie: this.cookieHeader() },
      reconnection,
      reconnectionDelay: 250,
      reconnectionDelayMax: 1000,
    });
  }
}

export async function connected(socket: LoadSocket, timeoutMs = 10_000): Promise<void> {
  if (socket.connected) return;
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("connect timeout"));
    }, timeoutMs);
    socket.once("connect", () => {
      clearTimeout(timer);
      resolve();
    });
    socket.once("connect_error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
  });
}

/** Unwraps an event acknowledgement, throwing the server's error code. */
export function ok<T>(ack: { ok: true; data: T } | { ok: false; error: { code: string } }): T {
  if (!ack.ok) throw new Error(ack.error.code);
  return ack.data;
}
