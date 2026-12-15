import {
  raceBoardQuerySchema,
  ratingBoardQuerySchema,
  speedBoardQuerySchema,
} from "@typinglab/shared";

import { handle } from "../../utils/http/handler.js";
import {
  champions,
  personalRankings,
  raceBoard,
  ratingBoard,
  speedBoard,
} from "./leaderboard.service.js";

export const leaderboardController = {
  speed: handle({ query: speedBoardQuerySchema, auth: "optional" }, ({ query, auth }) =>
    speedBoard(query, auth),
  ),
  races: handle({ query: raceBoardQuerySchema, auth: "optional" }, ({ query, auth }) =>
    raceBoard(query, auth),
  ),
  rating: handle({ query: ratingBoardQuerySchema, auth: "optional" }, ({ query, auth }) =>
    ratingBoard(query, auth),
  ),
  me: handle({ auth: "required" }, ({ auth }) => personalRankings(auth)),
  champions: handle({ auth: "optional" }, () => champions()),
};
