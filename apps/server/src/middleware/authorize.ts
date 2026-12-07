import { hasPermission, isStaff, type Permission } from "@typinglab/shared";
import type { RequestHandler } from "express";

import { usersRepository } from "../modules/users/users.repository.js";
import { HttpError } from "../utils/http-error.js";
import { assertAuthenticated } from "./authenticate.js";

/**
 * Admin-area authorization (docs/ADMIN.md §2).
 *
 * `requireStaff` re-reads the user's role and status from the database instead of
 * trusting the access token: a demoted or suspended account loses admin access at once,
 * not when its token expires. It replaces `req.auth.role` with the stored role, which
 * `requirePermission` then checks. Admin responses are never cached.
 */
export const requireStaff: RequestHandler = async (req, res, next) => {
  const auth = assertAuthenticated(req);
  const identity = await usersRepository.findIdentity(auth.userId);
  if (identity?.status !== "ACTIVE" || !isStaff(identity.role)) {
    throw new HttpError("FORBIDDEN", "Insufficient permissions");
  }
  req.auth = { ...auth, role: identity.role };
  res.setHeader("Cache-Control", "no-store");
  next();
};

/** Rejects the request with 403 unless the (database) role grants the permission. */
export function requirePermission(permission: Permission): RequestHandler {
  return (req, _res, next) => {
    const { role } = assertAuthenticated(req);
    if (!hasPermission(role, permission)) {
      throw new HttpError("FORBIDDEN", "Insufficient permissions");
    }
    next();
  };
}
