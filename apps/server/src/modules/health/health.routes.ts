import { Router } from "express";

import { healthController } from "./health.controller.js";

export const healthRoutes = Router()
  .get("/", healthController.get)
  .get("/live", healthController.live);
