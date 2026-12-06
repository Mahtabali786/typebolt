import { Router } from "express";

import { lessonsController } from "./lessons.controller.js";

// Mounted at /courses. Lesson progress and attempts arrive with the academy phase.
export const lessonsRoutes = Router()
  .get("/", lessonsController.listCourses)
  .get("/:slug", lessonsController.getCourse);
