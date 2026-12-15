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
  /** Progression level (1–30); its rank name is the player's title. */
  level: z.number().int().positive().default(1),
});

export const speedEntrySchema = playerSchema.extend({
  wpm: z.number(),
  accuracy: z.number(),
  achievedAt: isoDateTime,
  /**
   * Places gained (positive) or lost since the board as it stood a day ago (three hours ago
   * on today's board); null for a player who was not on it then.
   */
  change: z.number().int().nullable().default(null),
  /** The player's latest net wpm on this test, oldest first (at most eight). */
  recent: z.array(z.number()).default([]),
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
export const speedBoardSchema = boardSchema(speedEntrySchema).extend({
  /** The biggest climbers on this board since the comparison point (at most three). */
  risers: z.array(speedEntrySchema).default([]),
});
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

// --- Champions -----------------------------------------------------------------------------

/** A champion: a player and the result that won it. */
export const championSchema = z.object({
  username: z.string(),
  displayName: z.string(),
  avatarUrl: z.string().nullable(),
  countryCode: z.string().nullable(),
  level: z.number().int().positive(),
  /** Net wpm for speed titles; null for tournament wins. */
  wpm: z.number().nullable(),
  accuracy: z.number().nullable(),
  /** What it was won on, e.g. "60 s", "Weekly Cup". */
  label: z.string(),
  /** When it was set or won. */
  at: isoDateTime,
});
export type Champion = z.infer<typeof championSchema>;

export const CHAMPION_PERIODS = ["day", "week", "month"] as const;
export type ChampionPeriod = (typeof CHAMPION_PERIODS)[number];

const periodChampionsSchema = z.object({
  period: z.enum(CHAMPION_PERIODS),
  /** Start of the period under way. */
  from: isoDateTime,
  /** Its top three so far, on the 60-second English board. */
  leaders: z.array(championSchema),
  /** Who won the last completed period. */
  previous: championSchema.nullable(),
});

export const championsSchema = z.object({
  periods: z.array(periodChampionsSchema),
  /** Winners of the latest completed tournaments, newest first. */
  tournaments: z.array(championSchema),
  /** The all-time record holder of every speed board. */
  hallOfFame: z.array(championSchema),
  computedAt: isoDateTime,
});
export type Champions = z.infer<typeof championsSchema>;
