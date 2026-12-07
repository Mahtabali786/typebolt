import { rateLimit } from "express-rate-limit";

import { env } from "../config/env.js";
import { HttpError } from "../utils/http-error.js";

import { rateLimitStore } from "./rate-limit-store.js";

interface RateLimitOptions {
  windowMs: number;
  limit: number;
}

let limiters = 0;

/**
 * Per-client (IP) fixed-window limiter. Counters live in Redis when REDIS_URL is set
 * (shared by every API process), otherwise in process memory. If Redis is unreachable the
 * request is let through (and the outage shows in the health check) rather than failing.
 */
export function createRateLimiter({ windowMs, limit }: RateLimitOptions) {
  limiters += 1;
  const store = rateLimitStore(`ip${String(limiters)}`);
  return rateLimit({
    windowMs,
    limit,
    ...(store && { store, passOnStoreError: true }),
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (_req, res, next) => {
      next(
        new HttpError("RATE_LIMITED", "Too many requests, please slow down", {
          retryAfterSeconds: Number(res.getHeader("Retry-After") ?? Math.ceil(windowMs / 1000)),
        }),
      );
    },
  });
}

export const apiRateLimiter = createRateLimiter({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  limit: env.RATE_LIMIT_MAX,
});
