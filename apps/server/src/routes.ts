import { Router } from "express";

import { authenticate } from "./middleware/authenticate.js";
import { csrfProtection } from "./middleware/csrf.js";
import { apiRateLimiter } from "./middleware/rate-limit.js";
import { achievementsRoutes } from "./modules/achievements/achievements.routes.js";
import { adminRoutes } from "./modules/admin/admin.routes.js";
import { analyticsRoutes } from "./modules/analytics/analytics.routes.js";
import { challengesRoutes } from "./modules/challenges/challenges.routes.js";
import { coachRoutes } from "./modules/coach/coach.routes.js";
import { authRoutes } from "./modules/auth/auth.routes.js";
import { competitionsRoutes } from "./modules/competitions/competitions.routes.js";
import { contestsRoutes } from "./modules/contests/contests.routes.js";
import { examsRoutes } from "./modules/exams/exams.routes.js";
import { healthRoutes } from "./modules/health/health.routes.js";
import { leaderboardRoutes } from "./modules/leaderboard/leaderboard.routes.js";
import { academyRoutes } from "./modules/academy/academy.routes.js";
import { matchmakingRoutes } from "./modules/matchmaking/matchmaking.routes.js";
import { platformRoutes } from "./modules/platform/platform.routes.js";
import { practiceRoutes } from "./modules/practice/practice.routes.js";
import { raceRoutes } from "./modules/race/race.routes.js";
import { tournamentsRoutes } from "./modules/tournaments/tournaments.routes.js";
import { blocksRoutes, friendsRoutes, reportsRoutes } from "./modules/social/social.routes.js";
import { shareRoutes, testsRoutes } from "./modules/tests/tests.routes.js";
import { typingRoutes } from "./modules/typing/typing.routes.js";
import { avatarsRoutes } from "./modules/users/avatars.routes.js";
import { usersRoutes } from "./modules/users/users.routes.js";

/** Versioned REST API, mounted at API_PREFIX (/api/v1). */
export function createApiRouter(): Router {
  const api = Router();
  // Health is exempt from rate limiting so load-balancer probes never get throttled.
  api.use("/health", healthRoutes);
  // Public, immutable images: served before rate limiting, auth and CSRF.
  api.use("/avatars", avatarsRoutes);
  api.use("/share", shareRoutes);
  api.use(apiRateLimiter);
  api.use(csrfProtection);
  api.use(authenticate);
  api.use("/platform", platformRoutes);
  api.use("/auth", authRoutes);
  api.use("/users", usersRoutes);
  api.use("/typing", typingRoutes);
  api.use("/tests", testsRoutes);
  api.use("/analytics", analyticsRoutes);
  api.use("/practice", practiceRoutes);
  api.use("/coach", coachRoutes);
  api.use("/courses", academyRoutes);
  api.use("/exams", examsRoutes);
  api.use("/challenges", challengesRoutes);
  api.use("/competitions", competitionsRoutes);
  api.use("/contests", contestsRoutes);
  api.use("/tournaments", tournamentsRoutes);
  api.use("/races", raceRoutes);
  api.use("/matchmaking", matchmakingRoutes);
  api.use("/leaderboards", leaderboardRoutes);
  api.use("/achievements", achievementsRoutes);
  api.use("/friends", friendsRoutes);
  api.use("/blocks", blocksRoutes);
  api.use("/reports", reportsRoutes);
  api.use("/admin", adminRoutes);
  return api;
}
