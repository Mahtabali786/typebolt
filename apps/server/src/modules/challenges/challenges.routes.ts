import { Router } from "express";

import { challengesController } from "./challenges.controller.js";

// Mounted at /challenges. The current challenges are public (with progress when signed in).
export const challengesRoutes = Router()
  .get("/current", challengesController.current)
  .post("/:id/start", challengesController.start);
