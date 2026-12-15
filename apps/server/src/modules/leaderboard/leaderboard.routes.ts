import { Router } from "express";

import { leaderboardController } from "./leaderboard.controller.js";

// Mounted at /leaderboards. See docs/RANKINGS.md §3.
export const leaderboardRoutes = Router()
  .get("/speed", leaderboardController.speed)
  .get("/races", leaderboardController.races)
  .get("/rating", leaderboardController.rating)
  .get("/me", leaderboardController.me)
  .get("/champions", leaderboardController.champions);
