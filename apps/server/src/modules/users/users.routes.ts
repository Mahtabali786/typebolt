import { Router } from "express";

import { usersController } from "./users.controller.js";

// "/me" is registered before "/:username" so it is never captured as a username.
export const usersRoutes = Router()
  .get("/me", usersController.me)
  .get("/:username", usersController.profile);
