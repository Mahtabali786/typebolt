import { createHash, randomInt } from "node:crypto";

import {
  analyzePerformance,
  buildDrill,
  buildKeyReport,
  DEFAULT_TEST_SETUP,
  graphemes,
  isOrdinaryText,
  languageCodeSchema,
  MAX_SEED,
  nextLevel,
  normalizeSetup,
  PRACTICE_MODES,
  practiceModeFromSlug,
  testSetupSchema,
  type Exercise,
  type ExercisesQuery,
  type KeyReport,
  type LanguageCode,
  type PerformanceProfile,
  type PracticeMode,
  type PracticeProgress,
  type PracticeSession,
  type StartPracticeRequest,
} from "@typinglab/shared";

import { z } from "zod";

import { analyticsRepository } from "../analytics/analytics.repository.js";
import { aggregateMistakes, toKeyAnalytics } from "../analytics/analytics.compute.js";
import { issueAttempt } from "../tests/tests.service.js";
import { toPage } from "../../utils/http/pagination.js";
import type { Page } from "../../utils/http/response.js";
import { practiceRepository } from "./practice.repository.js";

const DAY_MS = 86_400_000;
/** Key statistics and mistakes behind the profile. */
const PROFILE_WINDOW_DAYS = 30;
/** Regular tests behind the baseline and the trend findings. */
const PROFILE_TESTS = 20;
const MISTAKES_ANALYSED = 300;
/** Drills behind levels and progress. */
const PROGRESS_WINDOW_DAYS = 90;
/** Long drills (stamina) get more time to be submitted than the default grace period. */
const DRILL_EXTRA_LIFETIME_MS = 15 * 60_000;
const COMPARED_KEYS = 8;
/** Results behind the key report: enough for a rare letter to be judged and compared. */
const KEY_TESTS = 100;
const KEY_DRILLS = 60;

const round = (value: number | null, digits = 1) =>
  value === null ? null : Math.round(value * 10 ** digits) / 10 ** digits;

export async function listExercises(query: ExercisesQuery): Promise<Page<Exercise>> {
  const [exercises, total] = await practiceRepository.listExercises(query);
  return toPage(exercises, total, query);
}

/** Weaknesses and recommendations from the user's recent verified statistics. */
export async function getProfile(userId: string, now = new Date()): Promise<PerformanceProfile> {
  const scope = {
    userId,
    from: new Date(now.getTime() - PROFILE_WINDOW_DAYS * DAY_MS),
    to: now,
    mode: null,
  };
  const [keys, bigrams, mistakes, recent] = await Promise.all([
    analyticsRepository.stats(scope, "KEY", 1),
    analyticsRepository.stats(scope, "BIGRAM", 1),
    analyticsRepository.recentMistakes(scope, MISTAKES_ANALYSED),
    practiceRepository.recentTests(userId, PROFILE_TESTS),
  ]);
  const errors = aggregateMistakes(mistakes, 10);
  return analyzePerformance({
    keys: keys.map(toKeyAnalytics),
    bigrams: bigrams.map(toKeyAnalytics),
    recent,
    substitutions: errors.substitutions,
    words: errors.words,
  });
}

const count = z.number().nonnegative();
const storedKeyStats = z.record(
  z.string(),
  z.object({
    presses: count,
    errors: count,
    totalLatencyMs: count,
    missed: count.optional(),
    hesitations: count.optional(),
    timed: count.optional(),
    cappedMs: count.optional(),
    cappedSquaredMs: count.optional(),
  }),
);
const setupKind = z.object({
  mode: z.string(),
  wordSet: z.string().default("common"),
  challenge: z.string().default("standard"),
});

/**
 * How each key is doing in the user's ordinary tests, and in the drills that worked on it.
 * In the language of the latest test unless one is given: keys mean little across scripts.
 */
export async function getKeyReport(
  userId: string,
  requested?: LanguageCode,
  now = new Date(),
): Promise<KeyReport> {
  const language =
    requested ??
    languageCodeSchema.catch("en").parse(await practiceRepository.latestLanguage(userId));
  const since = new Date(now.getTime() - PROGRESS_WINDOW_DAYS * DAY_MS);
  const [tests, drills] = await Promise.all([
    practiceRepository.keyRuns(userId, "TEST", language, since, KEY_TESTS),
    practiceRepository.keyRuns(userId, "PRACTICE", language, since, KEY_DRILLS),
  ]);
  const typed = (rows: typeof tests) =>
    rows.flatMap((row) => {
      const keys = storedKeyStats.safeParse(row.result?.keyStats);
      return row.result && row.completedAt && keys.success
        ? [
            {
              at: row.completedAt.toISOString(),
              wpm: row.result.wpm,
              accuracy: row.result.accuracy,
              keys: keys.data,
              exercise: row.exerciseAttempt,
            },
          ]
        : [];
    });
  return buildKeyReport(
    language,
    typed(
      tests.filter((row) => {
        const setup = setupKind.safeParse(row.test.setup);
        return setup.success && isOrdinaryText(setup.data);
      }),
    ),
    typed(drills).flatMap(({ exercise, ...run }) => {
      const mode = practiceModeFromSlug(exercise?.exercise.slug ?? null);
      return exercise && mode
        ? [
            {
              ...run,
              mode,
              level: exercise.difficultyLevel,
              passed: exercise.passed === true,
              focusKeys: exercise.focusKeys,
            },
          ]
        : [];
    }),
  );
}

/** The same daily drill all day for a user, a different one each day. */
function dailySeed(userId: string, now: Date): number {
  const digest = createHash("sha256")
    .update(`${userId}:${now.toISOString().slice(0, 10)}`)
    .digest();
  return digest.readUInt32BE(0) % (MAX_SEED + 1);
}

/** Drill verdicts grouped by mode, newest first. */
async function drillsByMode(userId: string, now: Date) {
  const drills = await practiceRepository.drills(
    userId,
    new Date(now.getTime() - PROGRESS_WINDOW_DAYS * DAY_MS),
  );
  const byMode = new Map<PracticeMode, typeof drills>();
  for (const drill of drills) {
    const mode = practiceModeFromSlug(drill.exercise.slug);
    if (!mode) continue;
    byMode.set(mode, [...(byMode.get(mode) ?? []), drill]);
  }
  return { drills, byMode };
}

const verdicts = (drills: readonly { difficultyLevel: number; passed: boolean | null }[]) =>
  drills.map((drill) => ({ level: drill.difficultyLevel, passed: drill.passed === true }));

/**
 * Generates a drill for the user's current weaknesses at the level their recent verdicts
 * earned, and issues it as a practice test. The client plays it and submits it through
 * the regular submission endpoint, which re-scores it and records the verdict.
 */
export async function startSession(
  userId: string,
  request: StartPracticeRequest,
  now = new Date(),
): Promise<PracticeSession> {
  const [profile, { byMode }] = await Promise.all([
    getProfile(userId, now),
    drillsByMode(userId, now),
  ]);
  const level = nextLevel(verdicts(byMode.get(request.mode) ?? []));
  const seed = request.mode === "daily" ? dailySeed(userId, now) : randomInt(0, MAX_SEED + 1);
  const drill = buildDrill({
    mode: request.mode,
    level,
    seed,
    language: request.language,
    profile,
    focusKeys: request.keys,
    minutes: request.minutes,
  });

  const setup = normalizeSetup(
    testSetupSchema.parse({
      ...DEFAULT_TEST_SETUP,
      mode: "custom",
      customText: drill.text,
      language: request.language,
      stopOnError: drill.stopOnError,
    }),
  );
  const exerciseId = await practiceRepository.ensureBuiltInExercise(request.mode, request.language);
  const issued = await issueAttempt(
    userId,
    setup,
    seed,
    {
      context: "PRACTICE",
      exercise: {
        exerciseId,
        focusKeys: drill.focusKeys,
        difficultyLevel: drill.level,
        targetWpm: drill.targets.wpm,
        targetAccuracy: drill.targets.accuracy,
      },
    },
    now,
    DRILL_EXTRA_LIFETIME_MS,
  );

  return {
    ...issued,
    drill: {
      mode: drill.mode,
      basedOn: drill.basedOn,
      title: drill.title,
      description: drill.description,
      focusKeys: drill.focusKeys,
      level: drill.level,
      targets: drill.targets,
    },
  };
}

/** Practice per mode, and regular tests before the first drill against tests since. */
export async function getProgress(userId: string, now = new Date()): Promise<PracticeProgress> {
  const { drills, byMode } = await drillsByMode(userId, now);

  const modes = PRACTICE_MODES.flatMap((mode) => {
    const list = byMode.get(mode) ?? [];
    if (list.length === 0) return [];
    const accuracies = list.flatMap((drill) =>
      drill.attempt.result ? [drill.attempt.result.accuracy] : [],
    );
    return [
      {
        mode,
        sessions: list.length,
        passed: list.filter((drill) => drill.passed).length,
        nextLevel: nextLevel(verdicts(list)),
        averageAccuracy: round(
          accuracies.length === 0
            ? null
            : accuracies.reduce((sum, value) => sum + value, 0) / accuracies.length,
        ),
        lastPractisedAt: list[0]?.attempt.completedAt?.toISOString() ?? null,
      },
    ];
  });

  const first = drills.at(-1)?.attempt.completedAt ?? null;
  let comparison: PracticeProgress["comparison"] = null;
  if (first) {
    // The single letters drilled most often.
    const counts = new Map<string, number>();
    for (const drill of drills) {
      for (const key of drill.focusKeys) {
        if (graphemes(key).length !== 1 || !/\p{L}/u.test(key)) continue;
        counts.set(key.toLowerCase(), (counts.get(key.toLowerCase()) ?? 0) + 1);
      }
    }
    const keys = [...counts]
      .sort((a, b) => b[1] - a[1])
      .slice(0, COMPARED_KEYS)
      .map(([key]) => key);
    const [periods, keyRows] = await Promise.all([
      practiceRepository.comparison(userId, first),
      practiceRepository.keyComparison(userId, keys, first),
    ]);
    const accuracy = (presses: number, errors: number) =>
      presses === 0 ? null : round(((presses - errors) / presses) * 100);
    comparison = {
      since: first.toISOString(),
      before: {
        tests: periods?.before_tests ?? 0,
        averageWpm: round(periods?.before_wpm ?? null),
        averageAccuracy: round(periods?.before_accuracy ?? null),
      },
      after: {
        tests: periods?.after_tests ?? 0,
        averageWpm: round(periods?.after_wpm ?? null),
        averageAccuracy: round(periods?.after_accuracy ?? null),
      },
      keys: keys.map((key) => {
        const row = keyRows.find((item) => item.key === key);
        return {
          key,
          before: row ? accuracy(row.before_presses, row.before_errors) : null,
          after: row ? accuracy(row.after_presses, row.after_errors) : null,
        };
      }),
    };
  }

  return {
    sessions: drills.length,
    passed: drills.filter((drill) => drill.passed).length,
    modes,
    comparison,
  };
}
