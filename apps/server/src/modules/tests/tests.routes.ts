import { Router } from "express";

import { testsController } from "./tests.controller.js";

// Submissions carry the event log; app.ts gives that path a larger body limit.

export const testsRoutes = Router()
  .post("/", testsController.issue)
  .post("/import", testsController.importGuest)
  .post("/:attemptId/submit", testsController.submit)
  .post("/:attemptId/share", testsController.share)
  .delete("/:attemptId/share", testsController.unshare);

/** Public share cards (mounted at /share). */
export const shareRoutes = Router().get("/results/:attemptId", testsController.sharedCard);
