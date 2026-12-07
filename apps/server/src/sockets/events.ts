import type { Ack, ClientToServerEvents, RaceErrorCode } from "@typinglab/shared";
import type { z } from "zod";

import { logger } from "../utils/logger.js";
import type { SocketData } from "./auth.js";
import type { AppSocket } from "./index.js";

/** An error that is safe to send to the client in an ack. */
export class SocketError extends Error {
  constructor(
    readonly code: RaceErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "SocketError";
  }
}

type AckedEvent = {
  [K in keyof ClientToServerEvents]: Parameters<ClientToServerEvents[K]> extends [
    unknown,
    (result: Ack<infer _T>) => void,
  ]
    ? K
    : never;
}[keyof ClientToServerEvents];

type AckData<E extends AckedEvent> = Parameters<ClientToServerEvents[E]>[1] extends (
  result: Ack<infer T>,
) => void
  ? T
  : never;

/** A small token bucket per socket and event: `perSecond` sustained, `burst` at once. */
function limiter(perSecond: number, burst: number) {
  let tokens = burst;
  let last = Date.now();
  return () => {
    const now = Date.now();
    tokens = Math.min(burst, tokens + ((now - last) / 1000) * perSecond);
    last = now;
    if (tokens < 1) return false;
    tokens -= 1;
    return true;
  };
}

export interface BindOptions {
  perSecond?: number;
  burst?: number;
}

/**
 * Registers an acknowledged event: validates the payload with its schema, enforces sign-in
 * and a per-socket rate limit, runs the handler and always answers with an `Ack`. Handler
 * errors never crash the socket; unexpected ones are logged and reported generically.
 */
export function bindAcked<E extends AckedEvent, S extends z.ZodType>(
  socket: AppSocket,
  event: E,
  schema: S,
  handler: (
    input: z.output<S>,
    auth: NonNullable<SocketData["auth"]>,
  ) => Promise<AckData<E>> | AckData<E>,
  options: BindOptions = {},
): void {
  const allow = limiter(options.perSecond ?? 2, options.burst ?? 5);
  const listener = async (payload: unknown, ack: unknown) => {
    if (typeof ack !== "function") return; // acked events without a callback are ignored
    const reply = ack as (result: Ack<AckData<E>>) => void;
    const fail = (code: RaceErrorCode, message: string) => {
      reply({ ok: false, error: { code, message } });
    };
    if (!allow()) {
      fail("RATE_LIMITED", "Too many requests, please slow down");
      return;
    }
    const { auth } = socket.data;
    if (!auth) {
      fail("UNAUTHORIZED", "Sign in to race");
      return;
    }
    const parsed = schema.safeParse(payload ?? {});
    if (!parsed.success) {
      fail("VALIDATION_FAILED", parsed.error.issues[0]?.message ?? "Invalid request");
      return;
    }
    try {
      reply({
        ok: true,
        data: await handler(parsed.data, auth),
      });
    } catch (error) {
      if (error instanceof SocketError) {
        fail(error.code, error.message);
        return;
      }
      logger.error("Socket handler failed", {
        event,
        error: error instanceof Error ? (error.stack ?? error.message) : String(error),
      });
      fail("INTERNAL_ERROR", "Something went wrong");
    }
  };
  // Socket.IO's typed `on` can't express a generic event name; the listener validates everything.
  (socket as unknown as { on: (name: string, fn: typeof listener) => void }).on(event, listener);
}

/** Registers a fire-and-forget event (no ack): validated and rate limited, errors logged. */
export function bindVolatile<S extends z.ZodType>(
  socket: AppSocket,
  event: "race:progress",
  schema: S,
  handler: (input: z.output<S>, auth: NonNullable<SocketData["auth"]>) => void,
  options: { perSecond: number; burst: number },
): void {
  const allow = limiter(options.perSecond, options.burst);
  socket.on(event, (payload: unknown) => {
    const { auth } = socket.data;
    if (!auth || !allow()) return;
    const parsed = schema.safeParse(payload);
    if (!parsed.success) return;
    try {
      handler(parsed.data, auth);
    } catch (error) {
      logger.warn("Socket event failed", { event, error: String(error) });
    }
  });
}
