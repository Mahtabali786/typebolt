import { Router } from "express";

import { competitionsController } from "./competitions.controller.js";

// Room creation, joining by code and invitations arrive with the multiplayer phase.
export const competitionsRoutes = Router()
  .get("/", competitionsController.list)
  .get("/:id", competitionsController.get);
