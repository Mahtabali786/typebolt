import { Router } from "express";

import { createRateLimiter } from "../../middleware/rate-limit.js";
import { contestsController } from "./contests.controller.js";

// Creating is capped per client here and per player per day in the service.
const createLimiter = createRateLimiter({ windowMs: 60 * 60_000, limit: 20 });

/** Mounted at /contests: typing competitions. */
export const contestsRoutes = Router()
  .get("/", contestsController.list)
  .get("/stats", contestsController.stats)
  .get("/daily", contestsController.daily)
  .get("/weekly", contestsController.weekly)
  .post("/", createLimiter, contestsController.create)
  .get("/:code", contestsController.get)
  .post("/:code/start", contestsController.start);
