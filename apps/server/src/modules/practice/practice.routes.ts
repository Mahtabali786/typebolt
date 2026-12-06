import { Router } from "express";

import { practiceController } from "./practice.controller.js";

// Personalised drill generation (weak keys, mistake patterns) arrives with the practice phase.
export const practiceRoutes = Router().get("/exercises", practiceController.listExercises);
