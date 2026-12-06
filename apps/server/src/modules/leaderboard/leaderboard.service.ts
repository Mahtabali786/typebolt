import type { RatingLeaderboardEntry, RatingLeaderboardQuery } from "@typinglab/shared";

import { HttpError } from "../../utils/http-error.js";
import { toSkipTake, toPage } from "../../utils/http/pagination.js";
import type { Page } from "../../utils/http/response.js";
import { leaderboardRepository } from "./leaderboard.repository.js";

export async function getRatingLeaderboard(
  query: RatingLeaderboardQuery,
): Promise<Page<RatingLeaderboardEntry>> {
  const season =
    query.season === undefined
      ? await leaderboardRepository.findSeasonActiveAt(new Date())
      : await leaderboardRepository.findSeasonByNumber(query.season);
  if (!season) throw HttpError.notFound("Season");

  const [ratings, total] = await leaderboardRepository.listRatings(season.id, query);
  const { skip } = toSkipTake(query);
  return toPage(
    ratings.map((entry, index) => ({
      // Positional rank; equal ratings are ordered by the stable tiebreaker.
      rank: skip + index + 1,
      username: entry.user.username,
      displayName: entry.user.profile?.displayName ?? entry.user.username,
      countryCode: entry.user.profile?.countryCode ?? null,
      rating: Math.round(entry.rating),
      gamesPlayed: entry.gamesPlayed,
    })),
    total,
    query,
  );
}
