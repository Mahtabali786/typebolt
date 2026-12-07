import { roomCodeSchema } from "@typinglab/shared";
import { Router } from "express";
import { z } from "zod";

import { HttpError } from "../../utils/http-error.js";
import { handle } from "../../utils/http/handler.js";
import { getRaceService } from "./race.instance.js";

// Mounted at /races. Live rooms are joined and played over Socket.IO; these are read-only.
export const raceRoutes = Router()
  .get(
    "/public",
    handle({}, () => getRaceService()?.publicRooms() ?? []),
  )
  .get(
    "/:code",
    handle({ params: z.object({ code: roomCodeSchema }) }, ({ params }) => {
      const state = getRaceService()?.roomState(params.code);
      if (!state) throw HttpError.notFound("Room");
      return state;
    }),
  );
