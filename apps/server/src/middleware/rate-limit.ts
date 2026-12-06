import { rateLimit } from "express-rate-limit";

import { env } from "../config/env.js";
import { HttpError } from "../utils/http-error.js";

interface RateLimitOptions {
  windowMs: number;
  limit: number;
}

/**
 * Per-client (IP) fixed-window limiter. The in-memory store is per process; a Redis store
 * replaces it when the API runs on more than one instance.
 */
export function createRateLimiter({ windowMs, limit }: RateLimitOptions) {
  return rateLimit({
    windowMs,
    limit,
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
