import { Router } from "express";

import { analyticsController } from "./analytics.controller.js";

export const analyticsRoutes = Router()
  .get("/summary", analyticsController.summary)
  .get("/overview", analyticsController.overview)
  .get("/keys", analyticsController.keys)
  .get("/errors", analyticsController.errors)
  .get("/personal-bests", analyticsController.personalBests)
  .get("/dna", analyticsController.dna);
