import { z } from "zod";

import {
  COMPETITION_STATUSES,
  COMPETITION_TYPES,
  COMPETITION_VISIBILITIES,
  MATCHMAKING_OUTCOMES,
  PARTICIPANT_STATUSES,
} from "../constants/enums.js";
import { isoDateTime } from "./api.js";
import { csvEnum, paginationQueryShape, sortQuery, uuidParam } from "./query.js";

const userRefSchema = z.object({ username: z.string(), displayName: z.string() });

// --- Competitions --------------------------------------------------------------------

/** Public lobby: open public competitions. */
export const competitionsQuerySchema = z.object({
  ...paginationQueryShape,
  sort: sortQuery(["createdAt"], "-createdAt"),
  type: csvEnum(COMPETITION_TYPES).optional(),
});
export type CompetitionsQuery = z.infer<typeof competitionsQuerySchema>;

export const competitionParamsSchema = z.object({ id: uuidParam });

export const competitionSummarySchema = z.object({
  id: z.uuid(),
  type: z.enum(COMPETITION_TYPES),
  status: z.enum(COMPETITION_STATUSES),
  visibility: z.enum(COMPETITION_VISIBILITIES),
  name: z.string().nullable(),
  languageCode: z.string(),
  roundCount: z.number().int(),
  participantCount: z.number().int().nonnegative(),
  host: userRefSchema.nullable(),
  createdAt: isoDateTime,
  startedAt: isoDateTime.nullable(),
  endedAt: isoDateTime.nullable(),
});
export type CompetitionSummary = z.infer<typeof competitionSummarySchema>;

export const competitionDetailSchema = competitionSummarySchema.extend({
  participants: z.array(
    userRefSchema.extend({
      status: z.enum(PARTICIPANT_STATUSES),
      finalPlace: z.number().int().nullable(),
      ratingBefore: z.number().nullable(),
      ratingAfter: z.number().nullable(),
    }),
  ),
});
export type CompetitionDetail = z.infer<typeof competitionDetailSchema>;

// --- Matchmaking ---------------------------------------------------------------------

export const matchmakingHistoryQuerySchema = z.object({ ...paginationQueryShape });

export const matchmakingRecordSchema = z.object({
  id: z.uuid(),
  type: z.enum(COMPETITION_TYPES),
  languageCode: z.string(),
  outcome: z.enum(MATCHMAKING_OUTCOMES),
  waitMs: z.number().int().nonnegative(),
  queuedAt: isoDateTime,
  competitionId: z.uuid().nullable(),
});
export type MatchmakingRecordDto = z.infer<typeof matchmakingRecordSchema>;

// --- Leaderboards --------------------------------------------------------------------

export const ratingLeaderboardQuerySchema = z.object({
  ...paginationQueryShape,
  /** Season number; defaults to the season active now. */
  season: z.coerce.number().int().positive().optional(),
});
export type RatingLeaderboardQuery = z.infer<typeof ratingLeaderboardQuerySchema>;

export const ratingLeaderboardEntrySchema = userRefSchema.extend({
  rank: z.number().int().positive(),
  countryCode: z.string().nullable(),
  rating: z.number(),
  gamesPlayed: z.number().int().nonnegative(),
});
export type RatingLeaderboardEntry = z.infer<typeof ratingLeaderboardEntrySchema>;
