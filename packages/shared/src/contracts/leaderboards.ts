import { z } from "zod";

import { isoDateTime } from "./api.js";
import { paginationQueryShape } from "./query.js";
import { languageCodeSchema } from "./typing.js";

/**
 * Leaderboards (docs/RANKINGS.md §3). Every board returns one page of entries plus the
 * viewer's own entry ("me"), both taken from the same ranking snapshot, so the page and
 * "your rank" always agree.
 */

export const LEADERBOARD_PERIODS = ["all", "month", "week", "day"] as const;
export type LeaderboardPeriod = (typeof LEADERBOARD_PERIODS)[number];
export const LEADERBOARD_SCOPES = ["global", "friends"] as const;

const boardQuery = {
  ...paginationQueryShape,
  scope: z.enum(LEADERBOARD_SCOPES).default("global"),
};

export const SPEED_BOARD_MODES = ["time", "words"] as const;
export const SPEED_BOARD_DURATIONS = [15, 30, 60, 120] as const;
export const SPEED_BOARD_WORD_COUNTS = [10, 25, 50, 100] as const;

/** Best verified net wpm per user on a standard test configuration. */
export const speedBoardQuerySchema = z
  .object({
    ...boardQuery,
    period: z.enum(LEADERBOARD_PERIODS).default("all"),
    mode: z.enum(SPEED_BOARD_MODES).default("time"),
    /** Seconds (time mode) or words (words mode). */
    length: z.coerce.number().int().positive().default(60),
    language: languageCodeSchema.default("en"),
  })
  .refine(
    (query) =>
      query.mode === "time"
        ? (SPEED_BOARD_DURATIONS as readonly number[]).includes(query.length)
        : (SPEED_BOARD_WORD_COUNTS as readonly number[]).includes(query.length),
    { error: "Unsupported test length", path: ["length"] },
  );
export type SpeedBoardQuery = z.infer<typeof speedBoardQuerySchema>;

export const RACE_BOARD_TYPES = ["all", "RANKED", "QUICK", "PRIVATE"] as const;

/** Race results per user in a period. */
export const raceBoardQuerySchema = z.object({
  ...boardQuery,
  period: z.enum(LEADERBOARD_PERIODS).default("month"),
  type: z.enum(RACE_BOARD_TYPES).default("all"),
  language: languageCodeSchema.default("en"),
});
export type RaceBoardQuery = z.infer<typeof raceBoardQuerySchema>;

/** Season ratings (ranked races). */
export const ratingBoardQuerySchema = z.object({
  ...boardQuery,
  /** Season number; defaults to the season active now. */
  season: z.coerce.number().int().positive().optional(),
});
export type RatingBoardQuery = z.infer<typeof ratingBoardQuerySchema>;

const playerSchema = z.object({
  rank: z.number().int().positive(),
  username: z.string(),
  displayName: z.string(),
  avatarUrl: z.string().nullable(),
  countryCode: z.string().nullable(),
});

export const speedEntrySchema = playerSchema.extend({
  wpm: z.number(),
  accuracy: z.number(),
  achievedAt: isoDateTime,
});
export const raceEntrySchema = playerSchema.extend({
  races: z.number().int(),
  wins: z.number().int(),
  podiums: z.number().int(),
  winRate: z.number(),
  averageWpm: z.number().nullable(),
});
export const ratingEntrySchema = playerSchema.extend({
  rating: z.number(),
  tier: z.string(),
  gamesPlayed: z.number().int(),
});
export type SpeedEntry = z.infer<typeof speedEntrySchema>;
export type RaceEntryDto = z.infer<typeof raceEntrySchema>;
export type RatingEntry = z.infer<typeof ratingEntrySchema>;

function boardSchema<T extends z.ZodType>(entry: T) {
  return z.object({
    entries: z.array(entry),
    /** The viewer's entry when they are ranked on this board. */
    me: entry.nullable(),
    total: z.number().int(),
    page: z.number().int(),
    pageSize: z.number().int(),
    /** The period covered (null = all time) and when the ranking was computed. */
    from: isoDateTime.nullable(),
    computedAt: isoDateTime,
  });
}
export const speedBoardSchema = boardSchema(speedEntrySchema);
export const raceBoardSchema = boardSchema(raceEntrySchema);
export const ratingBoardSchema = boardSchema(ratingEntrySchema).extend({
  season: z.object({ number: z.number().int(), name: z.string(), endsAt: isoDateTime }),
});
export type SpeedBoard = z.infer<typeof speedBoardSchema>;
export type RaceBoard = z.infer<typeof raceBoardSchema>;
export type RatingBoard = z.infer<typeof ratingBoardSchema>;

/** The signed-in user's standing on the main boards. */
export const personalRankingSchema = z.object({
  board: z.string(),
  label: z.string(),
  rank: z.number().int().nullable(),
  total: z.number().int(),
  value: z.number().nullable(),
  unit: z.enum(["wpm", "rating", "wins"]),
});
export type PersonalRanking = z.infer<typeof personalRankingSchema>;
