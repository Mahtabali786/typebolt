import { Router } from "express";

import { requirePermission as can, requireStaff } from "../../middleware/authorize.js";
import { createRateLimiter } from "../../middleware/rate-limit.js";
import { contentRoutes } from "../content/content.routes.js";
import { adminController as admin } from "./admin.controller.js";

/** Bounds bulk changes from one client (a stolen session, a runaway script). */
const writes = createRateLimiter({ windowMs: 60_000, limit: 60 });
const limitWrites = Router().use((req, res, next) => {
  if (req.method === "GET") {
    next();
    return;
  }
  void writes(req, res, next);
});

/**
 * Mounted at /admin. Every route needs a staff role read from the database
 * (`requireStaff`) and the permission named next to it (docs/ADMIN.md §2).
 */
export const adminRoutes = Router()
  .use(requireStaff)
  .use(limitWrites)
  .get("/me", admin.me)
  .get("/dashboard", can("dashboard.view"), admin.dashboard)
  .get("/audit-logs", can("audit.view"), admin.auditLogs)

  .get("/users", can("users.view"), admin.users)
  .get("/users/:id", can("users.view"), admin.user)
  .post("/users/:id/suspend", can("users.moderate"), admin.suspend)
  .post("/users/:id/reactivate", can("users.moderate"), admin.reactivate)
  .post("/users/:id/role", can("users.roles"), admin.changeRole)

  .get("/reports", can("reports.view"), admin.reports)
  .post("/reports/:id/resolve", can("reports.resolve"), admin.resolveReport)

  .get("/competitions/live", can("competitions.view"), admin.liveRooms)
  .get("/competitions", can("competitions.view"), admin.competitions)
  .post("/competitions/live/:code/cancel", can("competitions.manage"), admin.cancelRoom)

  .get("/achievements", can("achievements.manage"), admin.achievements)
  .patch("/achievements/:id", can("achievements.manage"), admin.updateAchievement)

  .get("/challenges", can("challenges.manage"), admin.challenges)
  .post("/challenges", can("challenges.manage"), admin.createChallenge)
  .patch("/challenges/:id", can("challenges.manage"), admin.updateChallenge)
  .delete("/challenges/:id", can("challenges.manage"), admin.deleteChallenge)

  .get("/settings", can("settings.manage"), admin.settings)
  .patch("/settings", can("settings.manage"), admin.updateSettings)

  .use("/content", can("content.manage"), contentRoutes);
