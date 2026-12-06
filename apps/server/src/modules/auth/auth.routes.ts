import { Router } from "express";

import { authController } from "./auth.controller.js";

// Sign-up, sign-in, refresh and sign-out arrive with the authentication phase.
export const authRoutes = Router().get("/session", authController.session);
