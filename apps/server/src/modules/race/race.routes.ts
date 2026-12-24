import {
  paginationQuerySchema,
  quickRaceSchema,
  roomCodeSchema,
  uuidParam,
  type RaceLiveStats,
  type RaceSeason,
} from "@typinglab/shared";
import { Router } from "express";
import { z } from "zod";

import { prisma } from "../../services/database.js";
import { TtlCache } from "../../utils/cache.js";
import { cacheAtEdge } from "../../utils/http/edge-cache.js";
import { HttpError } from "../../utils/http-error.js";
import { findActiveSeason } from "../rating/rating.service.js";
import { handle } from "../../utils/http/handler.js";
import { listGhosts } from "./race.ghosts.js";
import { raceHistory, raceResult } from "./race.history.js";
import { raceRepository } from "./race.repository.js";
import { getRaceService } from "./race.instance.js";
import { racesPlayed } from "./race.stats.js";

/** The season is the same for everyone and changes four times a year. */
const seasons = new TtlCache(60_000);

// Mounted at /races. Live rooms are joined and played over Socket.IO; these are read-only.
export const raceRoutes = Router()
  // The player's race stats behind the colourways they can pick (RACE_SKIN_INFO).
  .get(
    "/unlocks",
    handle({ auth: "required" }, ({ auth }) => raceRepository.unlockStats(auth.userId)),
  )
  // The current ranked season, and the player's rating in it (null before their first).
  .get(
    "/season",
    handle({ auth: "optional" }, async ({ auth }): Promise<RaceSeason | null> => {
      const season = await seasons.get("active", () => findActiveSeason());
      if (!season) return null;
      const mine = auth
        ? await prisma.competitionRating.findUnique({
            where: { userId_seasonId: { userId: auth.userId, seasonId: season.id } },
            select: { rating: true, gamesPlayed: true },
          })
        : null;
      return {
        number: season.number,
        name: season.name,
        endsAt: season.endsAt.toISOString(),
        rating: mine && mine.gamesPlayed > 0 ? Math.round(mine.rating) : null,
        gamesPlayed: mine?.gamesPlayed ?? 0,
      };
    }),
  )
  .get(
    "/public",
    handle({}, () => getRaceService()?.publicRooms() ?? []),
  )
  .get(
    "/live",
    handle(
      {},
      (): RaceLiveStats =>
        getRaceService()?.liveStats() ?? {
          online: 0,
          racing: { races: 0, players: 0 },
          waiting: 0,
          faces: [],
          races: [],
          waitingByLanguage: {},
        },
    ),
  )
  .get(
    "/played",
    handle({}, async ({ res }) => {
      const played = await racesPlayed();
      cacheAtEdge(res, 60, 3600);
      return played;
    }),
  )
  .get(
    "/online",
    handle({}, async () => (await getRaceService()?.onlinePlayers()) ?? { total: 0, players: [] }),
  )
  // Players whose best run can be raced (Race a ghost).
  .get(
    "/ghosts",
    handle({ query: quickRaceSchema, auth: "optional" }, ({ query, auth }) =>
      listGhosts(auth?.userId, query.language),
    ),
  )
  .get(
    "/history",
    handle({ query: paginationQuerySchema, auth: "required" }, ({ query, auth }) =>
      raceHistory(auth.userId, query),
    ),
  )
  .get(
    "/results/:id",
    handle({ params: z.object({ id: uuidParam }), auth: "required" }, ({ params, auth }) =>
      raceResult(params.id, auth.userId),
    ),
  )
  .get(
    "/:code",
    handle({ params: z.object({ code: roomCodeSchema }) }, ({ params }) => {
      const state = getRaceService()?.roomState(params.code);
      if (!state) throw HttpError.notFound("Room");
      return state;
    }),
  );
