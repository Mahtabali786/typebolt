import { createClient } from "redis";

import { env } from "../config/env.js";
import { logger } from "../utils/logger.js";

/**
 * The optional Redis connection (REDIS_URL). Today it holds rate-limit counters, so every
 * API process shares them and they survive restarts. Without REDIS_URL everything runs in
 * process memory, which is right for development and a single instance.
 *
 * Commands fail fast while Redis is unreachable (no offline queue), so a Redis outage
 * degrades rate limiting instead of stalling requests; the client keeps reconnecting.
 */
/** What the rest of the server uses of the connection. */
export interface RedisConnection {
  readonly isOpen: boolean;
  readonly isReady: boolean;
  ping(): Promise<string>;
  sendCommand(args: string[]): Promise<unknown>;
  close(): Promise<void>;
}
type Client = RedisConnection;

let client: Client | null | undefined;
let lastErrorLog = 0;

export function redisClient(): Client | null {
  if (client !== undefined) return client;
  if (!env.REDIS_URL) {
    client = null;
    return client;
  }
  const created = createClient({
    url: env.REDIS_URL,
    disableOfflineQueue: true,
    socket: { reconnectStrategy: (retries) => Math.min(retries * 200, 5_000) },
  });
  created.on("error", (error: unknown) => {
    // Reconnection retries can error many times a second: log at most once a minute.
    if (Date.now() - lastErrorLog < 60_000) return;
    lastErrorLog = Date.now();
    logger.error("Redis connection error", { error: String(error) });
  });
  created.on("ready", () => {
    logger.info("Redis connected");
  });
  created.connect().catch((error: unknown) => {
    logger.error("Redis connection failed", { error: String(error) });
  });
  client = created;
  return created;
}

/** For the health check: "disabled" when Redis isn't configured. */
export async function redisStatus(): Promise<"up" | "down" | "disabled"> {
  const redis = redisClient();
  if (!redis) return "disabled";
  if (!redis.isReady) return "down";
  try {
    return (await redis.ping()) === "PONG" ? "up" : "down";
  } catch {
    return "down";
  }
}

export async function closeRedis(): Promise<void> {
  if (client?.isOpen) await client.close();
  client = undefined;
}
