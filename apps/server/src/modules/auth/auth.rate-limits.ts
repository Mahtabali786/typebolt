import { createHash } from "node:crypto";

import type { Request } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";

import { env } from "../../config/env.js";
import { rateLimitStore } from "../../middleware/rate-limit-store.js";
import { HttpError } from "../../utils/http-error.js";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/**
 * Per-IP limits are relaxed under test (every test client shares 127.0.0.1); per-account
 * limits are not, so their behaviour stays covered by tests.
 */
const ipScale = env.NODE_ENV === "test" ? 100 : 1;

function limiter(name: string, windowMs: number, limit: number, key: (req: Request) => string) {
  const store = rateLimitStore(`auth:${name}`);
  return rateLimit({
    windowMs,
    limit,
    ...(store && { store, passOnStoreError: true }),
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: (req) => `${name}:${key(req)}`,
    handler: (_req, res, next) => {
      next(
        new HttpError("RATE_LIMITED", "Too many attempts. Please wait and try again.", {
          retryAfterSeconds: Number(res.getHeader("Retry-After") ?? Math.ceil(windowMs / 1000)),
        }),
      );
    },
  });
}

const byIp = (req: Request) => ipKeyGenerator(req.ip ?? "unknown");

/** Normalised identity from the (already JSON-parsed) body; falls back to the IP. */
function byBodyField(field: string) {
  return (req: Request) => {
    const value: unknown = (req.body as Record<string, unknown> | undefined)?.[field];
    // Hashed: counters may live in Redis, and must not hold email addresses or usernames.
    return typeof value === "string"
      ? createHash("sha256").update(value.trim().toLowerCase()).digest("base64url")
      : byIp(req);
  };
}

export const authLimits = {
  /** Credential stuffing from one IP. */
  loginByIp: limiter("login-ip", 15 * MINUTE, 30 * ipScale, byIp),
  /** Password guessing against one account from many IPs. */
  loginByAccount: limiter("login-account", 15 * MINUTE, 10, byBodyField("identifier")),
  register: limiter("register", HOUR, 10 * ipScale, byIp),
  /** Guest racers are cheap to make: still capped, so one client can't mint thousands. */
  guest: limiter("guest", HOUR, 20 * ipScale, byIp),
  forgotByIp: limiter("forgot-ip", HOUR, 10 * ipScale, byIp),
  /** Stops mail-bombing a single address. */
  forgotByEmail: limiter("forgot-email", HOUR, 3, byBodyField("email")),
  reset: limiter("reset", HOUR, 20 * ipScale, byIp),
  verify: limiter("verify", HOUR, 20 * ipScale, byIp),
  resendVerification: limiter("resend", HOUR, 5 * ipScale, byIp),
  refresh: limiter("refresh", MINUTE, 60 * ipScale, byIp),
  usernameCheck: limiter("username", MINUTE, 60 * ipScale, byIp),
  changePassword: limiter("change-password", HOUR, 10 * ipScale, byIp),
  /** Provider sign-ins (start and callback each count). */
  oauth: limiter("oauth", 15 * MINUTE, 40 * ipScale, byIp),
};
