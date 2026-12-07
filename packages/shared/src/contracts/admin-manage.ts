import { z } from "zod";

import {
  ACHIEVEMENT_CATEGORIES,
  CHALLENGE_PERIODS,
  COMPETITION_STATUSES,
  COMPETITION_TYPES,
} from "../constants/enums.js";
import { RACE_STATES } from "../race/state.js";
import { testSetupSchema } from "../text/setup.js";
import { isoDateTime } from "./api.js";
import { dateRangeQueryShape, paginationQueryShape, refineDateRange, sortQuery } from "./query.js";

/** Admin management of competitions, achievements, daily challenges and settings. */

export const adminIdParamsSchema = z.object({ id: z.uuid() });

const reason = z.string().trim().min(3).max(500);

// --- Competitions ---------------------------------------------------------------------------

/** A live room on this server. Players are shown by username only. */
export const liveRoomSchema = z.object({
  code: z.string(),
  competitionId: z.uuid(),
  state: z.enum(RACE_STATES),
  visibility: z.string(),
  language: z.string(),
  host: z.string(),
  players: z.array(z.object({ username: z.string(), connected: z.boolean() })),
  maxPlayers: z.number().int(),
  idleSeconds: z.number().int(),
});
export type LiveRoom = z.infer<typeof liveRoomSchema>;

export const adminCompetitionQuerySchema = z
  .object({
    ...paginationQueryShape,
    ...dateRangeQueryShape,
    status: z.enum(COMPETITION_STATUSES).optional(),
    type: z.enum(COMPETITION_TYPES).optional(),
    /** A username: races this player took part in. */
    player: z.string().trim().max(40).optional(),
    sort: sortQuery(["createdAt"], "-createdAt"),
  })
  .superRefine(refineDateRange);
export type AdminCompetitionQuery = z.infer<typeof adminCompetitionQuerySchema>;

export const adminCompetitionSchema = z.object({
  id: z.uuid(),
  type: z.enum(COMPETITION_TYPES),
  status: z.enum(COMPETITION_STATUSES),
  language: z.string(),
  players: z.number().int(),
  winner: z.string().nullable(),
  rated: z.boolean(),
  createdAt: isoDateTime,
  startedAt: isoDateTime.nullable(),
  endedAt: isoDateTime.nullable(),
});
export type AdminCompetition = z.infer<typeof adminCompetitionSchema>;

export const cancelRoomSchema = z.strictObject({ reason });

// --- Achievements ---------------------------------------------------------------------------

/**
 * Achievement rules are code (they need evaluation logic); staff manage how each one is
 * presented and rewarded, and can retire one. Unlocks already earned are kept.
 */
export const adminAchievementSchema = z.object({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  description: z.string(),
  category: z.enum(ACHIEVEMENT_CATEGORIES),
  target: z.number().int().nullable(),
  /** The rule, read-only. */
  criteria: z.unknown(),
  xpReward: z.number().int(),
  isSecret: z.boolean(),
  isActive: z.boolean(),
  sortOrder: z.number().int(),
  unlockedBy: z.number().int(),
});
export type AdminAchievement = z.infer<typeof adminAchievementSchema>;

export const achievementPatchSchema = z
  .strictObject({
    name: z.string().trim().min(1).max(60),
    description: z.string().trim().min(1).max(200),
    xpReward: z.number().int().min(0).max(5000),
    isSecret: z.boolean(),
    isActive: z.boolean(),
    sortOrder: z.number().int().min(0).max(10_000),
  })
  .partial()
  .refine((patch) => Object.keys(patch).length > 0, "Change at least one field");
export type AchievementPatch = z.infer<typeof achievementPatchSchema>;

// --- Daily challenges -----------------------------------------------------------------------

/** The test a challenge sets: any generated mode (custom text is not allowed). */
const challengeSetupSchema = testSetupSchema
  .omit({ customText: true, timeLimitSeconds: true })
  .refine((setup) => setup.mode !== "custom", {
    error: "Choose a generated mode (time, words, paragraph or code)",
    path: ["mode"],
  });

export const challengeCriteriaSchema = z.strictObject({
  minWpm: z.number().min(0).max(300).default(0),
  minAccuracy: z.number().min(0).max(100).default(90),
});

/** A UTC calendar date, "YYYY-MM-DD". */
const calendarDate = z.iso.date();

export const challengeInputSchema = z.strictObject({
  period: z.enum(CHALLENGE_PERIODS).default("DAILY"),
  /** Daily: the day. Weekly: the Monday the week starts on. */
  startsOn: calendarDate,
  title: z.string().trim().min(1).max(80),
  description: z.string().trim().min(1).max(500),
  languageCode: z.string().regex(/^[a-z]{2,3}$/),
  setup: challengeSetupSchema,
  criteria: challengeCriteriaSchema,
  xpReward: z.number().int().min(0).max(5000).default(50),
});
export type ChallengeInput = z.input<typeof challengeInputSchema>;
export const challengePatchSchema = challengeInputSchema
  .omit({ period: true, startsOn: true })
  .partial()
  .refine((patch) => Object.keys(patch).length > 0, "Change at least one field");
export type ChallengePatch = z.input<typeof challengePatchSchema>;

export const adminChallengeQuerySchema = z.object({
  ...paginationQueryShape,
  period: z.enum(CHALLENGE_PERIODS).optional(),
  /** upcoming: today and later (default); past: before today. */
  when: z.enum(["upcoming", "past", "all"]).default("upcoming"),
});
export type AdminChallengeQuery = z.infer<typeof adminChallengeQuerySchema>;

export const adminChallengeSchema = z.object({
  id: z.uuid(),
  period: z.enum(CHALLENGE_PERIODS),
  startsOn: z.string(),
  title: z.string(),
  description: z.string(),
  languageCode: z.string(),
  setup: z.unknown(),
  criteria: z.unknown(),
  xpReward: z.number().int(),
  attempts: z.number().int(),
  passed: z.number().int(),
});
export type AdminChallenge = z.infer<typeof adminChallengeSchema>;

// --- Platform settings ----------------------------------------------------------------------

/** Platform-wide switches, enforced by the server (docs/ADMIN.md §5). */
export const platformSettingsSchema = z.strictObject({
  /** New accounts can be created. */
  registrationOpen: z.boolean(),
  /** Players can search for quick matches (ranked races). */
  matchmakingEnabled: z.boolean(),
  /** Shown to everyone at the top of the site; null for none. */
  announcement: z.string().trim().min(1).max(280).nullable(),
});
export type PlatformSettings = z.infer<typeof platformSettingsSchema>;

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  registrationOpen: true,
  matchmakingEnabled: true,
  announcement: null,
};

export const platformSettingsPatchSchema = platformSettingsSchema
  .partial()
  .extend({ reason })
  .refine((patch) => Object.keys(patch).length > 1, "Change at least one setting");
export type PlatformSettingsPatch = z.input<typeof platformSettingsPatchSchema>;
