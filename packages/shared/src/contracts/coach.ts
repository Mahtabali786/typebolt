import { z } from "zod";

import { PRACTICE_MODES } from "../practice/modes.js";
import { ERROR_KINDS } from "../text/analysis.js";
import { isoDateTime } from "./api.js";
import { FINDING_KINDS, FINDING_SEVERITIES } from "./practice.js";

/**
 * The typing coach. The input is a summary built on the server from verified statistics:
 * aggregates only — no name, email, ids, dates, typed text or words (a typed word could
 * come from someone's private custom text). The same summary feeds the built-in rules
 * coach and, when configured, an AI provider.
 */
export const coachSummarySchema = z.object({
  tests: z.number().int().nonnegative(),
  averages: z.object({
    wpm: z.number().nullable(),
    accuracy: z.number().nullable(),
    consistency: z.number().nullable(),
  }),
  trend: z.object({
    direction: z.enum(["improving", "steady", "declining", "insufficient-data"]),
    wpmPerWeek: z.number().nullable(),
  }),
  findings: z.array(
    z.object({
      kind: z.enum(FINDING_KINDS),
      severity: z.enum(FINDING_SEVERITIES),
      mode: z.enum(PRACTICE_MODES),
      detail: z.string(),
    }),
  ),
  weakKeys: z.array(z.string()),
  weakCombinations: z.array(z.string()),
  commonSubstitutions: z.array(
    z.object({ expected: z.string(), typed: z.string(), count: z.number().int() }),
  ),
  errorKinds: z.array(z.object({ kind: z.enum(ERROR_KINDS), count: z.number().int() })),
  practice: z.array(
    z.object({
      mode: z.enum(PRACTICE_MODES),
      sessions: z.number().int(),
      passRate: z.number().nullable(),
      level: z.number().int(),
    }),
  ),
});
export type CoachSummary = z.infer<typeof coachSummarySchema>;

/**
 * What a coach returns. Text and a plan only: there is deliberately no field for scores,
 * so a model can't restate or "correct" verified statistics. Exercises name practice
 * modes; the drills themselves are generated deterministically by the server.
 */
export const coachAdviceSchema = z.object({
  assessment: z.string().min(1).max(700),
  weaknesses: z
    .array(z.object({ title: z.string().min(1).max(90), detail: z.string().min(1).max(320) }))
    .max(5),
  recommendations: z.array(z.string().min(1).max(320)).min(1).max(6),
  plan: z
    .array(
      z.object({
        day: z.number().int().min(1).max(7),
        focus: z.string().min(1).max(90),
        mode: z.enum(PRACTICE_MODES),
        minutes: z.number().int().min(3).max(30),
      }),
    )
    .min(1)
    .max(7),
  exercises: z
    .array(
      z.object({
        mode: z.enum(PRACTICE_MODES),
        title: z.string().min(1).max(90),
        reason: z.string().min(1).max(260),
      }),
    )
    .min(1)
    .max(5),
  encouragement: z.string().min(1).max(420),
});
export type CoachAdvice = z.infer<typeof coachAdviceSchema>;

export const COACH_SOURCES = ["ai", "rules"] as const;

/** Why the rules coach answered instead of the AI coach. */
export const COACH_NOTICES = [
  "ai-disabled",
  "daily-limit",
  "ai-unavailable",
  "not-enough-data",
  "unchanged",
] as const;
export type CoachNotice = (typeof COACH_NOTICES)[number];

export const coachReportSchema = z.object({
  advice: coachAdviceSchema,
  source: z.enum(COACH_SOURCES),
  generatedAt: isoDateTime,
  /** The verified numbers the advice was based on, shown beside it. */
  summary: coachSummarySchema,
  ai: z.object({
    enabled: z.boolean(),
    dailyLimit: z.number().int().nonnegative(),
    remainingToday: z.number().int().nonnegative(),
  }),
  notice: z.enum(COACH_NOTICES).nullable(),
});
export type CoachReport = z.infer<typeof coachReportSchema>;
