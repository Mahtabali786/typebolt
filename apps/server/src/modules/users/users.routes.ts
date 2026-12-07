import { AVATAR_MAX_BYTES, AVATAR_MIME_TYPES } from "@typinglab/shared";
import express, { Router } from "express";

import { usersController } from "./users.controller.js";

/** Avatar uploads are sent as the raw image body (Content-Type: image/png|jpeg|webp). */
const rawImage = express.raw({ type: [...AVATAR_MIME_TYPES], limit: AVATAR_MAX_BYTES });

// "/me…" routes are registered before "/:username" so "me" is never read as a username.
export const usersRoutes = Router()
  .get("/me", usersController.me)
  .patch("/me/profile", usersController.updateProfile)
  .put("/me/avatar", rawImage, usersController.setAvatar)
  .delete("/me/avatar", usersController.removeAvatar)
  .get("/me/settings", usersController.settings)
  .patch("/me/settings", usersController.updateSettings)
  .get("/me/preferences", usersController.preferences)
  .patch("/me/preferences", usersController.updatePreferences)
  .get("/:username", usersController.profile)
  .get("/:username/overview", usersController.overview)
  .get("/:username/races", usersController.races);
