import { Router } from "express";
import { z } from "zod";

import { createRateLimiter } from "../../middleware/rate-limit.js";
import { handle } from "../../utils/http/handler.js";
import { getTournament, getWeeklyTournament, register, withdraw } from "./tournaments.service.js";

const slugParams = z.object({ slug: z.string().regex(/^[a-z0-9-]{3,60}$/) });
const entryLimiter = createRateLimiter({ windowMs: 60_000, limit: 20 });

/** Mounted at /tournaments: the weekly knockout cup. Matches are played over Socket.IO. */
export const tournamentsRoutes = Router()
  .get(
    "/weekly",
    handle({ auth: "optional" }, ({ auth }) => getWeeklyTournament(auth?.userId)),
  )
  .get(
    "/:slug",
    handle({ params: slugParams, auth: "optional" }, ({ params, auth }) =>
      getTournament(params.slug, auth?.userId),
    ),
  )
  .post(
    "/:slug/entry",
    entryLimiter,
    handle({ params: slugParams, auth: "required" }, ({ params, auth }) =>
      register(params.slug, auth.userId),
    ),
  )
  .delete(
    "/:slug/entry",
    entryLimiter,
    handle({ params: slugParams, auth: "required" }, ({ params, auth }) =>
      withdraw(params.slug, auth.userId),
    ),
  );
