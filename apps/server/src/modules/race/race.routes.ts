import {
  paginationQuerySchema,
  roomCodeSchema,
  uuidParam,
  type RaceLiveStats,
} from "@typinglab/shared";
import { Router } from "express";
import { z } from "zod";

import { HttpError } from "../../utils/http-error.js";
import { handle } from "../../utils/http/handler.js";
import { raceHistory, raceResult } from "./race.history.js";
import { raceRepository } from "./race.repository.js";
import { getRaceService } from "./race.instance.js";
import { racesPlayed } from "./race.stats.js";

// Mounted at /races. Live rooms are joined and played over Socket.IO; these are read-only.
export const raceRoutes = Router()
  // The player's race stats behind the colourways they can pick (RACE_SKIN_INFO).
  .get(
    "/unlocks",
    handle({ auth: "required" }, ({ auth }) => raceRepository.unlockStats(auth.userId)),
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
    handle({}, () => racesPlayed()),
  )
  .get(
    "/online",
    handle({}, async () => (await getRaceService()?.onlinePlayers()) ?? { total: 0, players: [] }),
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
