import { z } from "zod";

import { CHALLENGE_PERIODS } from "../constants/enums.js";
import { testSetupSchema } from "../text/setup.js";
import { challengeCriteriaSchema } from "./admin-manage.js";
import { isoDateTime } from "./api.js";

/** Daily and weekly challenges, player side (docs/API.md). */

export const challengeParamsSchema = z.object({ id: z.uuid() });

/** What a challenge asks for: the stored criteria, with their defaults applied. */
export const challengeTargetsSchema = challengeCriteriaSchema.required();
export type ChallengeTargets = z.infer<typeof challengeTargetsSchema>;

/** The signed-in player's record on one challenge. */
export const challengeProgressSchema = z.object({
  /** Submitted at least one attempt. */
  attempted: z.boolean(),
  /** At least one attempt passed. */
  passed: z.boolean(),
});
export type ChallengeProgress = z.infer<typeof challengeProgressSchema>;

export const currentChallengeSchema = z.object({
  id: z.uuid(),
  period: z.enum(CHALLENGE_PERIODS),
  /** "YYYY-MM-DD" (UTC). Weekly challenges start on a Monday. */
  startsOn: z.string(),
  /** When the challenge closes (exclusive). */
  endsAt: isoDateTime,
  title: z.string(),
  description: z.string(),
  languageCode: z.string(),
  setup: testSetupSchema,
  criteria: challengeTargetsSchema,
  xpReward: z.number().int(),
  /** Null when signed out. */
  progress: challengeProgressSchema.nullable(),
});
export type CurrentChallenge = z.infer<typeof currentChallengeSchema>;

export const currentChallengesSchema = z.object({
  daily: currentChallengeSchema.nullable(),
  weekly: currentChallengeSchema.nullable(),
});
export type CurrentChallenges = z.infer<typeof currentChallengesSchema>;

/** A started challenge: an issued test (played and submitted like any other) plus its goal. */
export const challengeSessionSchema = z.object({
  attemptId: z.uuid(),
  seed: z.number().int(),
  setup: testSetupSchema,
  expiresAt: isoDateTime,
  challenge: z.object({
    id: z.uuid(),
    period: z.enum(CHALLENGE_PERIODS),
    title: z.string(),
    criteria: challengeTargetsSchema,
    xpReward: z.number().int(),
  }),
});
export type ChallengeSession = z.infer<typeof challengeSessionSchema>;

/** The verdict on a submitted challenge attempt (part of the submission response). */
export const challengeOutcomeSchema = z.object({
  challengeId: z.uuid(),
  period: z.enum(CHALLENGE_PERIODS),
  title: z.string(),
  criteria: challengeTargetsSchema,
  /** Verified and meeting every criterion. */
  passed: z.boolean(),
  /** XP this submission earned: the reward on the first pass, 0 afterwards. */
  xpAwarded: z.number().int(),
});
export type ChallengeOutcome = z.infer<typeof challengeOutcomeSchema>;
