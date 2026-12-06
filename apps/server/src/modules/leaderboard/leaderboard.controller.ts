import { ratingLeaderboardQuerySchema } from "@typinglab/shared";

import { handle } from "../../utils/http/handler.js";
import { getRatingLeaderboard } from "./leaderboard.service.js";

export const leaderboardController = {
  rating: handle({ query: ratingLeaderboardQuerySchema }, ({ query }) =>
    getRatingLeaderboard(query),
  ),
};
