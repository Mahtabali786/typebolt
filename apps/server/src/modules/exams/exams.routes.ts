import { Router } from "express";

import { createRateLimiter } from "../../middleware/rate-limit.js";
import { examsController } from "./exams.controller.js";

/** Starting a sitting creates rows; a burst limit keeps scripted clients from flooding it. */
const startLimiter = createRateLimiter({ windowMs: 60_000, limit: 10 });

// Mounted at /exams. The catalogue is public; sittings and reports need an account.
export const examsRoutes = Router()
  .get("/", examsController.list)
  .get("/attempts", examsController.attempts)
  .get("/attempts/:attemptId", examsController.report)
  .post("/:slug/start", startLimiter, examsController.start)
  .get("/:slug", examsController.get);
