import { Router } from "express";

import { healthController } from "./health.controller.js";

export const healthRoutes = Router()
  .get("/", healthController.get)
  .get("/ready", healthController.ready)
  .get("/live", healthController.live);
