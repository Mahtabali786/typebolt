import { Router } from "express";

import { typingController } from "./typing.controller.js";

// Issuing tests (POST /tests) and submitting attempts arrive with the typing-engine phase.
export const typingRoutes = Router()
  .get("/words", typingController.getWords)
  .get("/attempts", typingController.listAttempts);
