import { z } from "zod";

import { EMPTY_SHOWCASE, showcaseSchema } from "../achievements/progression.js";

import { isoDateTime } from "./api.js";

/** Friends, blocking, reports and public profiles (docs/RANKINGS.md §5). */

export const usernameBodySchema = z.strictObject({ username: z.string().trim().min(1).max(40) });
export const usernameParamSchema = z.object({ username: z.string().min(1).max(40) });

export const socialUserSchema = z.object({
  username: z.string(),
  displayName: z.string(),
  avatarUrl: z.string().nullable(),
});
export type SocialUser = z.infer<typeof socialUserSchema>;

export const friendSchema = socialUserSchema.extend({ since: isoDateTime });
export const friendRequestSchema = socialUserSchema.extend({
  direction: z.enum(["incoming", "outgoing"]),
  sentAt: isoDateTime,
});
export const blockedUserSchema = socialUserSchema.extend({ blockedAt: isoDateTime });
export type Friend = z.infer<typeof friendSchema>;
export type FriendRequest = z.infer<typeof friendRequestSchema>;
export type BlockedUser = z.infer<typeof blockedUserSchema>;

/** The viewer's relationship to another user. */
export const RELATIONSHIPS = [
  "self",
  "none",
  "friends",
  "request_sent",
  "request_received",
  "blocked",
] as const;
export type Relationship = (typeof RELATIONSHIPS)[number];

export const REPORT_REASONS = [
  "CHEATING",
  "OFFENSIVE_CONTENT",
  "HARASSMENT",
  "SPAM",
  "OTHER",
] as const;

/** A report about a user, or about one of their results or races. */
export const createReportSchema = z.strictObject({
  username: z.string().trim().min(1).max(40),
  reason: z.enum(REPORT_REASONS),
  /** Optional: the result (attempt) or race (competition) the report is about. */
  attemptId: z.uuid().optional(),
  competitionId: z.uuid().optional(),
  details: z.string().trim().max(1000).optional(),
});
export type CreateReportRequest = z.input<typeof createReportSchema>;

/** Public profile extras: stats, rating, achievements, streak and the viewer's relationship. */
export const profileOverviewSchema = z.object({
  relationship: z.enum(RELATIONSHIPS),
  stats: z.object({
    testsCompleted: z.number().int(),
    bestWpm: z.number().nullable(),
    averageWpm: z.number().nullable(),
    averageAccuracy: z.number().nullable(),
    races: z.number().int(),
    wins: z.number().int(),
    streakDays: z.number().int(),
    /** WPM of the latest verified tests (up to 20), oldest first: the profile's trend line. */
    recentWpm: z.array(z.number()).default([]),
  }),
  rating: z
    .object({
      rating: z.number(),
      tier: z.string(),
      gamesPlayed: z.number().int(),
      season: z.number().int(),
    })
    .nullable(),
  personalBests: z.array(
    z.object({ label: z.string(), wpm: z.number(), accuracy: z.number(), achievedAt: isoDateTime }),
  ),
  achievements: z.array(
    z.object({
      code: z.string(),
      name: z.string(),
      description: z.string(),
      unlockedAt: isoDateTime,
    }),
  ),
  /** The owner's chosen title, frame, avatar, banner and featured achievements. */
  showcase: showcaseSchema.default(EMPTY_SHOWCASE),
  /** Results the owner published as shareable cards. */
  sharedResults: z.array(
    z.object({
      attemptId: z.uuid(),
      wpm: z.number(),
      accuracy: z.number(),
      sharedAt: isoDateTime,
      /** The run's speed through the test (WPM, up to 30 points): the card's trend line. */
      samples: z.array(z.number()).default([]),
    }),
  ),
});
export type ProfileOverview = z.infer<typeof profileOverviewSchema>;

export const profileRaceSchema = z.object({
  competitionId: z.uuid(),
  type: z.enum(["RANKED", "QUICK", "PRIVATE", "TOURNAMENT"]),
  endedAt: isoDateTime,
  players: z.number().int(),
  place: z.number().int().nullable(),
  wpm: z.number().nullable(),
  ratingDelta: z.number().nullable(),
});
export type ProfileRace = z.infer<typeof profileRaceSchema>;
