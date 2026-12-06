import type { UserRole } from "@typinglab/shared";
import type { Request, RequestHandler } from "express";

import { readAccessToken } from "../modules/auth/auth.cookies.js";
import { verifyAccessToken } from "../modules/auth/auth.tokens.js";
import type { AuthContext } from "../types/auth.js";
import { HttpError } from "../utils/http-error.js";

/**
 * Global, non-blocking: attaches `req.auth` when a valid token is present. An invalid or
 * expired token does not fail public routes; it is recorded in `req.authFailure` and only
 * surfaced by routes that require authentication (so clients know to refresh).
 */
export const authenticate: RequestHandler = async (req, _res, next) => {
  const token = readAccessToken(req);
  if (token) {
    try {
      req.auth = await verifyAccessToken(token);
    } catch (error) {
      if (!(error instanceof HttpError)) throw error;
      req.authFailure = error.code === "TOKEN_EXPIRED" ? "TOKEN_EXPIRED" : "UNAUTHORIZED";
    }
  }
  next();
};

export function assertAuthenticated(req: Request): AuthContext {
  if (req.auth) return req.auth;
  if (req.authFailure === "TOKEN_EXPIRED") {
    throw new HttpError("TOKEN_EXPIRED", "Access token expired");
  }
  throw new HttpError("UNAUTHORIZED", "Authentication required");
}

/** Rejects anonymous requests with 401. */
export const requireAuth: RequestHandler = (req, _res, next) => {
  assertAuthenticated(req);
  next();
};

/** Rejects requests whose role is not listed with 403 (401 if anonymous). */
export function requireRole(...roles: [UserRole, ...UserRole[]]): RequestHandler {
  return (req, _res, next) => {
    const { role } = assertAuthenticated(req);
    if (!roles.includes(role)) throw new HttpError("FORBIDDEN", "Insufficient permissions");
    next();
  };
}
