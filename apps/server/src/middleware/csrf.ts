import { CSRF_HEADER } from "@typinglab/shared";
import type { RequestHandler } from "express";

import { env } from "../config/env.js";
import { COOKIE_NAMES, readCookie, setCsrfCookie } from "../modules/auth/auth.cookies.js";
import { generateToken, safeEqual } from "../utils/crypto.js";
import { HttpError } from "../utils/http-error.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const allowedOrigins = new Set(env.CORS_ORIGINS);

/**
 * CSRF defence in depth for cookie-authenticated, state-changing requests:
 *
 * 1. Origin check — browsers attach `Origin` to every cross-origin request and to all
 *    same-origin POST/PUT/PATCH/DELETE; anything not on the allow-list is rejected. This also
 *    covers requests that carry no cookies yet (e.g. a forged login).
 * 2. Double-submit token — when the request carries cookies, `X-CSRF-Token` must equal the
 *    CSRF cookie. A cross-site page can neither read that cookie nor set the header.
 *
 * Requests without cookies (API clients using Bearer tokens) cannot be CSRF'd and skip step 2.
 * SameSite=Lax cookies already block most cross-site sends; this closes the same-site gaps.
 */
export const csrfProtection: RequestHandler = (req, res, next) => {
  const existing = readCookie(req, COOKIE_NAMES.csrf);
  if (!existing) setCsrfCookie(res, generateToken());

  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }

  const origin = req.get("origin");
  if (origin !== undefined && !allowedOrigins.has(origin)) {
    throw new HttpError("CSRF_INVALID", "Cross-origin request blocked");
  }

  if (req.get("cookie")) {
    const header = req.get(CSRF_HEADER);
    if (!existing || !header || !safeEqual(existing, header)) {
      throw new HttpError("CSRF_INVALID", "Missing or invalid CSRF token");
    }
  }
  next();
};
