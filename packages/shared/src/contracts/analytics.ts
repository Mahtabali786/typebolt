import { z } from "zod";

import { ERROR_KINDS } from "../text/analysis.js";
import { TEST_SETUP_MODES } from "../text/setup.js";
import { isoDateTime } from "./api.js";

/** Analytics API contracts. Every view takes the same filters: a time range and a test mode. */

export const ANALYTICS_RANGES = ["7d", "30d", "90d", "all"] as const;
export type AnalyticsRange = (typeof ANALYTICS_RANGES)[number];

export const analyticsFiltersSchema = z.object({
  range: z.enum(ANALYTICS_RANGES).default("30d"),
  /** A test mode, or all modes when absent. */
  mode: z.enum(TEST_SETUP_MODES).optional(),
});
export type AnalyticsFilters = z.infer<typeof analyticsFiltersSchema>;

/** Kept for the compact dashboard summary. */
export const analyticsSummaryQuerySchema = z.object({
  range: z.enum(ANALYTICS_RANGES).default("30d"),
});

export const analyticsSummarySchema = z.object({
  range: z.enum(ANALYTICS_RANGES),
  tests: z.number().int().nonnegative(),
  averageWpm: z.number().nullable(),
  averageAccuracy: z.number().nullable(),
  bestWpm: z.number().nullable(),
  typingSeconds: z.number().int().nonnegative(),
});
export type AnalyticsSummary = z.infer<typeof analyticsSummarySchema>;

// --- Overview ------------------------------------------------------------------------------

const periodStatsSchema = z.object({
  tests: z.number().int().nonnegative(),
  averageWpm: z.number().nullable(),
  averageRawWpm: z.number().nullable(),
  averageAccuracy: z.number().nullable(),
  averageConsistency: z.number().nullable(),
  bestWpm: z.number().nullable(),
  typingSeconds: z.number().int().nonnegative(),
});
export type PeriodStats = z.infer<typeof periodStatsSchema>;

export const timelinePointSchema = z.object({
  /** Start of the bucket, YYYY-MM-DD in the user's time zone. */
  date: z.iso.date(),
  tests: z.number().int().positive(),
  averageWpm: z.number(),
  averageRawWpm: z.number(),
  averageAccuracy: z.number(),
  averageConsistency: z.number(),
});
export type TimelinePoint = z.infer<typeof timelinePointSchema>;

/** One finished test, for charts that show every run rather than a day's average. */
export const testPointSchema = z.object({
  at: z.iso.datetime({ offset: true }),
  wpm: z.number(),
  rawWpm: z.number(),
  accuracy: z.number(),
  consistency: z.number(),
  seconds: z.number().nonnegative(),
});
export type TestPoint = z.infer<typeof testPointSchema>;

/** How many of the period's latest tests the overview lists, oldest first. */
export const ANALYTICS_RECENT_TESTS = 60;

export const analyticsOverviewSchema = z.object({
  range: z.enum(ANALYTICS_RANGES),
  mode: z.enum(TEST_SETUP_MODES).nullable(),
  current: periodStatsSchema,
  /** The same-length period just before; null for "all". */
  previous: periodStatsSchema.nullable(),
  /** Least-squares trend of WPM over the period, in WPM per week; null with too little data. */
  wpmPerWeek: z.number().nullable(),
  bucket: z.enum(["day", "week"]),
  timeline: z.array(timelinePointSchema),
  /** The period's latest tests (up to ANALYTICS_RECENT_TESTS), oldest first. */
  tests: z.array(testPointSchema),
  characters: z.object({
    correct: z.number().int(),
    incorrect: z.number().int(),
    extra: z.number().int(),
    missed: z.number().int(),
  }),
  /** Tests per consistency band (0–20, 20–40, … 80–100). */
  consistencyBands: z.array(
    z.object({ from: z.number(), to: z.number(), tests: z.number().int() }),
  ),
});
export type AnalyticsOverview = z.infer<typeof analyticsOverviewSchema>;

// --- Keys and letter pairs -----------------------------------------------------------------

export const keyAnalyticsSchema = z.object({
  key: z.string(),
  presses: z.number().int(),
  errors: z.number().int(),
  /** Percent of presses that were correct. */
  accuracy: z.number(),
  averageLatencyMs: z.number(),
});
export type KeyAnalytics = z.infer<typeof keyAnalyticsSchema>;

/** What each key cost in words per minute (`wpmImpact`), over several tests. */
export const keyImpactSummarySchema = z.object({
  /** Tests measured: the period's latest ones, from when this began to be recorded. */
  tests: z.number().int().positive(),
  currentWpm: z.number(),
  recoverableWpm: z.number(),
  potentialWpm: z.number(),
  keys: z.array(
    z.object({
      key: z.string(),
      wrong: z.number().int(),
      slow: z.number().int(),
      wrongWpm: z.number(),
      slowWpm: z.number(),
      totalWpm: z.number(),
    }),
  ),
});
export type KeyImpactSummary = z.infer<typeof keyImpactSummarySchema>;

export const analyticsKeysSchema = z.object({
  range: z.enum(ANALYTICS_RANGES),
  mode: z.enum(TEST_SETUP_MODES).nullable(),
  keys: z.array(keyAnalyticsSchema),
  /** Letter pairs with the lowest accuracy (enough presses to be meaningful). */
  weakBigrams: z.array(keyAnalyticsSchema),
  /** Letter pairs with the slowest transition. */
  slowBigrams: z.array(keyAnalyticsSchema),
  /** Null when no test in the period has been measured. */
  impact: keyImpactSummarySchema.nullable().default(null),
});
export type AnalyticsKeys = z.infer<typeof analyticsKeysSchema>;

// --- Error patterns ------------------------------------------------------------------------

export const analyticsErrorsSchema = z.object({
  range: z.enum(ANALYTICS_RANGES),
  mode: z.enum(TEST_SETUP_MODES).nullable(),
  /** Word mistakes analysed (the most recent ones, bounded). */
  analysed: z.number().int(),
  kinds: z.array(z.object({ kind: z.enum(ERROR_KINDS), count: z.number().int() })),
  substitutions: z.array(
    z.object({ expected: z.string(), typed: z.string(), count: z.number().int() }),
  ),
  words: z.array(z.object({ word: z.string(), count: z.number().int() })),
  /** Whole-word mistakes you repeat: what you meant and what you typed ("the" → "teh"). */
  wordPatterns: z
    .array(z.object({ expected: z.string(), typed: z.string(), count: z.number().int() }))
    .default([]),
});
export type AnalyticsErrors = z.infer<typeof analyticsErrorsSchema>;

// --- Personal bests ------------------------------------------------------------------------

export const personalBestSchema = z.object({
  configKey: z.string(),
  label: z.string(),
  mode: z.enum(TEST_SETUP_MODES),
  wpm: z.number(),
  accuracy: z.number(),
  achievedAt: isoDateTime,
  attemptId: z.uuid(),
});
export type PersonalBest = z.infer<typeof personalBestSchema>;

// --- Typing DNA ----------------------------------------------------------------------------

export const IMPROVEMENT_DIRECTIONS = [
  "improving",
  "steady",
  "declining",
  "insufficient-data",
] as const;

export const typingDnaSchema = z.object({
  /** Based on the last 90 days. */
  tests: z.number().int(),
  averageWpm: z.number().nullable(),
  averageAccuracy: z.number().nullable(),
  averageConsistency: z.number().nullable(),
  bestWpm: z.number().nullable(),
  strongestKeys: z.array(keyAnalyticsSchema),
  weakestKeys: z.array(keyAnalyticsSchema),
  commonErrors: z.array(
    z.object({ expected: z.string(), typed: z.string(), count: z.number().int() }),
  ),
  improvement: z.object({
    direction: z.enum(IMPROVEMENT_DIRECTIONS),
    wpmPerWeek: z.number().nullable(),
  }),
  /** All-time records over every verified test. */
  records: z
    .object({
      tests: z.number().int(),
      typingSeconds: z.number().int(),
      bestWpm: z.number().nullable(),
      /** Best accuracy over 100+ correct characters. */
      bestAccuracy: z.number().nullable(),
      /** Best consistency over 15+ seconds. */
      bestConsistency: z.number().nullable(),
      longestTestSeconds: z.number().int().nullable(),
    })
    .default({
      tests: 0,
      typingSeconds: 0,
      bestWpm: null,
      bestAccuracy: null,
      bestConsistency: null,
      longestTestSeconds: null,
    }),
  generatedAt: isoDateTime,
});
export type TypingDna = z.infer<typeof typingDnaSchema>;
