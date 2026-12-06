import { Router } from "express";

import { leaderboardController } from "./leaderboard.controller.js";

// Mounted at /leaderboards. WPM-by-mode, country and friends boards arrive later.
export const leaderboardRoutes = Router().get("/rating", leaderboardController.rating);
