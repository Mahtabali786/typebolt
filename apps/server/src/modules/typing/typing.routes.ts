import { Router } from "express";

import { typingController } from "./typing.controller.js";

export const typingRoutes = Router().get("/words", typingController.getWords);
