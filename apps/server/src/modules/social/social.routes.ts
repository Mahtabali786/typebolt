import { Router } from "express";

import { createRateLimiter } from "../../middleware/rate-limit.js";
import { socialController } from "./social.controller.js";

// Abuse controls: requests and blocks are capped per client, reports more tightly.
const requestLimiter = createRateLimiter({ windowMs: 60 * 60_000, limit: 60 });
const reportLimiter = createRateLimiter({ windowMs: 60 * 60_000, limit: 10 });

/** Mounted at /friends. */
export const friendsRoutes = Router()
  .get("/", socialController.friends)
  .get("/requests", socialController.requests)
  .post("/requests", requestLimiter, socialController.sendRequest)
  .post("/requests/:username/accept", socialController.acceptRequest)
  .delete("/requests/:username", socialController.removeRequest)
  .delete("/:username", socialController.removeFriend);

/** Mounted at /blocks. */
export const blocksRoutes = Router()
  .get("/", socialController.blocked)
  .post("/", requestLimiter, socialController.block)
  .delete("/:username", socialController.unblock);

/** Mounted at /reports. */
export const reportsRoutes = Router().post("/", reportLimiter, socialController.report);
