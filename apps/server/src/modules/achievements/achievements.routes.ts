import { Router } from "express";

import { achievementsController } from "./achievements.controller.js";

export const achievementsRoutes = Router()
  .get("/", achievementsController.list)
  .get("/me", achievementsController.mine)
  .get("/progression", achievementsController.progression)
  .put("/showcase", achievementsController.showcase);
