import type { Store } from "express-rate-limit";
import { RedisStore, type RedisReply } from "rate-limit-redis";

import { redisClient, type RedisConnection } from "../services/redis.js";

/** A Redis-backed counter store; keys are `tl:rl:<name>:<client key>`. */
export function redisRateLimitStore(redis: RedisConnection, name: string): Store {
  return new RedisStore({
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
