import {
  levelInfo,
  parseShowcase,
  ratingTier,
  sanitizeShowcase,
  type PaginationQuery,
  type ProfileOverview,
  type ProfileRace,
} from "@typinglab/shared";

import type { AuthContext } from "../../types/auth.js";
import { toPage } from "../../utils/http/pagination.js";
import type { Page } from "../../utils/http/response.js";
import { streakOf } from "../achievements/achievements.engine.js";
import { getPersonalBests } from "../analytics/analytics.service.js";
import { raceHistory } from "../race/race.history.js";
import { findActiveSeason } from "../rating/rating.service.js";
import { relationshipBetween } from "../social/social.service.js";
import { usersRepository } from "./users.repository.js";
import { findVisibleUser } from "./users.service.js";

/**
 * Public profile extras (docs/RANKINGS.md §5): stats, rating, personal bests, achievements,
 * shared result cards and race history. Same visibility rules as the profile itself.
 * Only verified results count, so stats match what leaderboards show.
 */

const round1 = (value: number) => Math.round(value * 10) / 10;
const maybeRound1 = (value: number | null | undefined) =>
  value === null || value === undefined ? null : round1(value);

/** A stored run's per-second WPM, thinned to at most `max` evenly spaced points. */
export function sampleWpm(samples: unknown, max = 30): number[] {
  if (!Array.isArray(samples)) return [];
  const wpm = samples.flatMap((sample: unknown) =>
    typeof sample === "object" &&
    sample !== null &&
    "wpm" in sample &&
    typeof sample.wpm === "number" &&
    Number.isFinite(sample.wpm)
      ? [round1(sample.wpm)]
      : [],
  );
  if (wpm.length <= max) return wpm;
  return Array.from(
    { length: max },
    (_, index) => wpm[Math.round((index * (wpm.length - 1)) / (max - 1))] ?? 0,
  );
}

export async function profileOverview(
  username: string,
  viewer: AuthContext | undefined,
  now = new Date(),
): Promise<ProfileOverview> {
  const user = await findVisibleUser(username, viewer);
  const season = await findActiveSeason(now);
  const [relationship, [tests], [races], streakDays, rating, bests, achievements, shared, recent] =
    await Promise.all([
      viewer ? relationshipBetween(viewer.userId, user.id) : Promise.resolve("none" as const),
      usersRepository.testStats(user.id),
      usersRepository.raceStats(user.id),
      streakOf(user.id, now),
      season ? usersRepository.seasonRating(user.id, season.id) : Promise.resolve(null),
      getPersonalBests(user.id),
      usersRepository.unlockedAchievements(user.id),
      usersRepository.sharedResults(user.id, 6),
      usersRepository.recentWpm(user.id, 20),
    ]);

  return {
    relationship,
    stats: {
      testsCompleted: tests?.tests ?? 0,
      bestWpm: maybeRound1(tests?.best),
      averageWpm: maybeRound1(tests?.average_wpm),
      averageAccuracy: maybeRound1(tests?.average_accuracy),
      races: races?.races ?? 0,
      wins: races?.wins ?? 0,
      streakDays,
      recentWpm: recent.reverse().map(round1),
    },
    rating:
      season && rating && rating.gamesPlayed > 0
        ? {
            rating: Math.round(rating.rating),
            tier: ratingTier(rating.rating),
            gamesPlayed: rating.gamesPlayed,
            season: season.number,
          }
        : null,
    personalBests: bests.slice(0, 8).map((best) => ({
      label: best.label,
      wpm: round1(best.wpm),
      accuracy: round1(best.accuracy),
      achievedAt: best.achievedAt,
    })),
    achievements: achievements.flatMap((row) =>
      row.unlockedAt
        ? [
            {
              code: row.achievement.code,
              name: row.achievement.name,
              description: row.achievement.description,
              unlockedAt: row.unlockedAt.toISOString(),
            },
          ]
        : [],
    ),
    showcase: sanitizeShowcase(
      parseShowcase(user.profile.showcase),
      levelInfo(user.profile.xp).level,
      new Set(achievements.flatMap((row) => (row.unlockedAt ? [row.achievement.code] : []))),
    ),
    sharedResults: shared.flatMap((result) =>
      result.sharedAt
        ? [
            {
              attemptId: result.attemptId,
              wpm: round1(result.wpm),
              accuracy: round1(result.accuracy),
              sharedAt: result.sharedAt.toISOString(),
              samples: sampleWpm(result.speedSamples),
            },
          ]
        : [],
    ),
  };
}

/** A user's competition history, as visible on their profile. */
export async function profileRaces(
  username: string,
  viewer: AuthContext | undefined,
  query: PaginationQuery,
): Promise<Page<ProfileRace>> {
  const user = await findVisibleUser(username, viewer);
  const page = await raceHistory(user.id, query);
  return toPage(
    page.items.map((item) => ({
      competitionId: item.competitionId,
      type: item.type,
      endedAt: item.endedAt,
      players: item.players,
      place: item.place,
      wpm: item.wpm,
      ratingDelta: item.ratingDelta,
    })),
    page.pagination.totalItems,
    query,
  );
}
