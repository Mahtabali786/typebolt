import { Router } from "express";

import { practiceController } from "./practice.controller.js";

export const practiceRoutes = Router()
  .get("/exercises", practiceController.listExercises)
  .get("/profile", practiceController.profile)
  .get("/progress", practiceController.progress)
  .post("/sessions", practiceController.start);
