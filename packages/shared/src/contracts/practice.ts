import { z } from "zod";

import { DIFFICULTIES, EXERCISE_TYPES } from "../constants/enums.js";
import { PRACTICE_LEVELS, PRACTICE_MODES } from "../practice/modes.js";
import { testSetupSchema } from "../text/setup.js";
import { isoDateTime } from "./api.js";
import { languageCodeSchema } from "./typing.js";
import { csvEnum, paginationQueryShape, sortQuery } from "./query.js";

export const exercisesQuerySchema = z.object({
  ...paginationQueryShape,
  sort: sortQuery(["title", "createdAt"], "title"),
  type: csvEnum(EXERCISE_TYPES).optional(),
  difficulty: csvEnum(DIFFICULTIES).optional(),
  language: languageCodeSchema.optional(),
});
export type ExercisesQuery = z.infer<typeof exercisesQuerySchema>;

export const exerciseSchema = z.object({
  id: z.uuid(),
  slug: z.string().nullable(),
  type: z.enum(EXERCISE_TYPES),
  title: z.string(),
  description: z.string().nullable(),
  languageCode: z.string(),
  difficulty: z.enum(DIFFICULTIES),
});
export type Exercise = z.infer<typeof exerciseSchema>;

// --- Personalised practice -----------------------------------------------------------------

export const practiceModeSchema = z.enum(PRACTICE_MODES);

export const FINDING_KINDS = [
  "weak-keys",
  "weak-combinations",
  "declining-accuracy",
  "inconsistent-speed",
  "low-accuracy",
  "punctuation",
  "numbers",
  "capitalization",
  "difficult-words",
  "stamina",
  "ready-for-speed",
] as const;
export type FindingKind = (typeof FINDING_KINDS)[number];

export const FINDING_SEVERITIES = ["high", "medium", "low"] as const;
export type FindingSeverity = (typeof FINDING_SEVERITIES)[number];

/** One detected weakness and the practice mode that targets it. */
export const findingSchema = z.object({
  kind: z.enum(FINDING_KINDS),
  severity: z.enum(FINDING_SEVERITIES),
  mode: practiceModeSchema,
  title: z.string(),
  detail: z.string(),
  /** Keys or letter pairs involved, when the finding is about specific keys. */
  keys: z.array(z.string()),
});
export type Finding = z.infer<typeof findingSchema>;

export const performanceProfileSchema = z.object({
  /** Verified tests the profile is based on (most recent first, bounded). */
  tests: z.number().int().nonnegative(),
  baseline: z.object({
    wpm: z.number().nullable(),
    accuracy: z.number().nullable(),
    consistency: z.number().nullable(),
  }),
  weakKeys: z.array(z.string()),
  weakCombinations: z.array(z.string()),
  difficultWords: z.array(z.string()),
  /** Most important first. */
  findings: z.array(findingSchema),
  recommendedModes: z.array(practiceModeSchema),
});
export type PerformanceProfile = z.infer<typeof performanceProfileSchema>;

export const drillTargetsSchema = z.object({
  /** Null when there is no speed baseline yet. */
  wpm: z.number().nullable(),
  accuracy: z.number(),
});
export type DrillTargets = z.infer<typeof drillTargetsSchema>;

/** Most keys one drill can focus on. */
export const PRACTICE_FOCUS_KEYS_MAX = 6;

export const startPracticeRequestSchema = z.object({
  mode: practiceModeSchema,
  language: languageCodeSchema.default("en"),
  /**
   * Letters to drill instead of the weak keys found in the user's history (the weakest keys
   * of one result, from its "Practise these keys"). Used by the weak-keys and accuracy drills.
   */
  keys: z
    .array(
      z
        .string()
        .regex(/^\p{L}$/u)
        .transform((key) => key.toLowerCase()),
    )
    .max(PRACTICE_FOCUS_KEYS_MAX)
    .optional(),
  /** About how long the drill should take at the user's own speed. */
  minutes: z.number().int().min(1).max(5).optional(),
});
export type StartPracticeRequest = z.infer<typeof startPracticeRequestSchema>;

/** A generated drill, issued as a typing test the client plays and submits like any other. */
export const practiceSessionSchema = z.object({
  attemptId: z.uuid(),
  seed: z.number().int(),
  setup: testSetupSchema,
  expiresAt: isoDateTime,
  drill: z.object({
    mode: practiceModeSchema,
    /** The mode whose generator built the text (differs from `mode` for the daily drill). */
    basedOn: practiceModeSchema,
    title: z.string(),
    description: z.string(),
    focusKeys: z.array(z.string()),
    level: z.number().int().min(PRACTICE_LEVELS.min).max(PRACTICE_LEVELS.max),
    targets: drillTargetsSchema,
  }),
});
export type PracticeSession = z.infer<typeof practiceSessionSchema>;

/** The verdict on a submitted drill (part of the submission response). */
export const practiceOutcomeSchema = z.object({
  mode: practiceModeSchema,
  level: z.number().int(),
  targets: drillTargetsSchema,
  passed: z.boolean(),
});
export type PracticeOutcome = z.infer<typeof practiceOutcomeSchema>;

// --- Key report --------------------------------------------------------------------------

export const keyReportQuerySchema = z.object({ language: languageCodeSchema.optional() });

const keyMeasureSchema = z.object({
  /** Times the key was due: presses plus skips. */
  presses: z.number().int().nonnegative(),
  /** Wrong presses plus skips. */
  errors: z.number().int().nonnegative(),
  accuracy: z.number(),
  /** Average time before a press. */
  responseMs: z.number(),
  /** How even the presses are (100 = every press as long); null with too few measured. */
  consistency: z.number().nullable(),
  /** Presses that took over twice the test's median, in percent; null when not measured. */
  hesitations: z.number().nullable(),
});
export type KeyMeasure = z.infer<typeof keyMeasureSchema>;

const keyPointSchema = z.object({
  at: isoDateTime,
  accuracy: z.number(),
  responseMs: z.number(),
});
export type KeyPoint = z.infer<typeof keyPointSchema>;

export const keyReportSchema = z.object({
  language: languageCodeSchema,
  /** Ordinary tests behind the report. */
  tests: z.number().int().nonnegative(),
  /** Averages of the latest tests (up to 10): the "my average" benchmark. */
  averageWpm: z.number().nullable(),
  averageAccuracy: z.number().nullable(),
  keys: z.array(
    z.object({
      key: z.string(),
      /** The latest presses (enough to judge, however many tests that takes). */
      current: keyMeasureSchema,
      /** The same amount of typing before that; null without enough. */
      previous: keyMeasureSchema.nullable(),
      /** Oldest first. */
      history: z.array(keyPointSchema),
      /** This key in the drills that focused on it; null without any. */
      drills: z
        .object({
          sessions: z.number().int().positive(),
          first: keyPointSchema,
          latest: keyPointSchema,
        })
        .nullable(),
    }),
  ),
  /** Latest drills, newest first: what the next plan builds on. */
  recentDrills: z.array(
    z.object({
      at: isoDateTime,
      mode: practiceModeSchema,
      level: z.number().int(),
      passed: z.boolean(),
      keys: z.array(z.string()),
    }),
  ),
});
export type KeyReport = z.infer<typeof keyReportSchema>;
export type KeyReportKey = KeyReport["keys"][number];

const comparisonPeriodSchema = z.object({
  tests: z.number().int().nonnegative(),
  averageWpm: z.number().nullable(),
  averageAccuracy: z.number().nullable(),
});

export const practiceProgressSchema = z.object({
  sessions: z.number().int().nonnegative(),
  passed: z.number().int().nonnegative(),
  modes: z.array(
    z.object({
      mode: practiceModeSchema,
      sessions: z.number().int().nonnegative(),
      passed: z.number().int().nonnegative(),
      /** The level the next drill of this mode will use. */
      nextLevel: z.number().int(),
      averageAccuracy: z.number().nullable(),
      lastPractisedAt: isoDateTime.nullable(),
    }),
  ),
  /**
   * Regular tests before the first drill in the window against tests since, and the
   * accuracy of the practised keys over the same split. Null without any practice.
   */
  comparison: z
    .object({
      since: isoDateTime,
      before: comparisonPeriodSchema,
      after: comparisonPeriodSchema,
      keys: z.array(
        z.object({
          key: z.string(),
          before: z.number().nullable(),
          after: z.number().nullable(),
        }),
      ),
    })
    .nullable(),
});
export type PracticeProgress = z.infer<typeof practiceProgressSchema>;
