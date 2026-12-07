import { Router } from "express";

import { createRateLimiter } from "../../middleware/rate-limit.js";
import { coachController } from "./coach.controller.js";

/**
 * Asking the AI coach is limited twice: a short burst limit per client here, and a daily
 * allowance per user in the service (AI_COACH_DAILY_LIMIT).
 */
const refreshLimiter = createRateLimiter({ windowMs: 60_000, limit: 5 });

export const coachRoutes = Router()
  .get("/", coachController.report)
  .post("/refresh", refreshLimiter, coachController.refresh);
