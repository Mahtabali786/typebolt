import type { Store } from "express-rate-limit";
import { RedisStore, type RedisReply } from "rate-limit-redis";

import { redisClient, type RedisConnection } from "../services/redis.js";

/**
 * express-rate-limit starts `init` (which loads the store's Lua scripts) without awaiting
 * it. When Redis isn't connected yet, e.g. at start-up, that rejection would go unhandled.
 * The store reloads its scripts on first use anyway, so the failure is safe to absorb.
 */
class StartupSafeRedisStore extends RedisStore {
  override async init(...args: Parameters<RedisStore["init"]>): Promise<void> {
    try {
      await super.init(...args);
    } catch {
      // Loaded lazily by the first request instead.
    }
  }
}

/** A Redis-backed counter store; keys are `tl:rl:<name>:<client key>`. */
export function redisRateLimitStore(redis: RedisConnection, name: string): Store {
  return new StartupSafeRedisStore({
    prefix: `tl:rl:${name}:`,
    sendCommand: (...args: string[]) => redis.sendCommand(args) as Promise<RedisReply>,
  });
}

/**
 * The counter store for a rate limiter: Redis when REDIS_URL is set (shared by every API
 * process), otherwise express-rate-limit's in-memory default. `name` keeps each limiter's
 * keys apart.
 */
export function rateLimitStore(name: string): Store | undefined {
  const redis = redisClient();
  return redis ? redisRateLimitStore(redis, name) : undefined;
}
