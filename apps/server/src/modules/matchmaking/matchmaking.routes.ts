import { Router } from "express";

import { matchmakingController } from "./matchmaking.controller.js";

// Joining and leaving the live queue happens over Socket.IO (Redis-backed) in the multiplayer phase.
export const matchmakingRoutes = Router().get("/history", matchmakingController.history);
