import { Router } from "express";

import { academyController } from "./academy.controller.js";

// Mounted at /courses. Content reads are public (with progress when signed in).
export const academyRoutes = Router()
  .get("/", academyController.listCourses)
  .post("/exercises/:exerciseId/start", academyController.startExercise)
  .get("/:slug", academyController.getCourse)
  .get("/:slug/journal", academyController.getJournal)
  .get("/:slug/lessons/:lesson", academyController.getLesson);
