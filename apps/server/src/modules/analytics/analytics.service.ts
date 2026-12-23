import {
  ANALYTICS_RECENT_TESTS,
  describeSetup,
  testSetupSchema,
  wpmImpact,
  type AnalyticsErrors,
  type AnalyticsFilters,
  type AnalyticsKeys,
  type AnalyticsOverview,
  type AnalyticsRange,
  type AnalyticsSummary,
  type KeyImpactSummary,
  type PeriodStats,
  type PersonalBest,
  type TestSetupMode,
  type TypingDna,
} from "@typinglab/shared";

import type { TestMode } from "../../generated/prisma/client.js";
import {
  aggregateMistakes,
  improvementDirection,
  slowest,
  strongest,
  toKeyAnalytics,
  usableTrend,
  weakest,
} from "./analytics.compute.js";
import {
  analyticsRepository,
  type KeyCostRow,
  type PeriodRow,
  type Window,
} from "./analytics.repository.js";

const DAY_MS = 86_400_000;
const RANGE_DAYS: Record<Exclude<AnalyticsRange, "all">, number> = {
  "7d": 7,
  "30d": 30,
  "90d": 90,
};
const MODE: Record<TestSetupMode, TestMode> = {
  time: "TIME",
  words: "WORDS",
  paragraph: "QUOTE",
  code: "CODE",
  custom: "CUSTOM",
};
/** Bounds that keep every analytics response small and meaningful. */
const MIN_KEY_PRESSES = 5;
const MIN_BIGRAM_PRESSES = 8;
const MISTAKES_ANALYSED = 2000;
const KEY_COST_TESTS = 200;
const DNA_RANGE: AnalyticsRange = "90d";

/** Start of a rolling window ending now; `undefined` for all time. */
export function rangeStart(range: AnalyticsRange, now: Date = new Date()): Date | undefined {
  return range === "all" ? undefined : new Date(now.getTime() - RANGE_DAYS[range] * DAY_MS);
}

function window(userId: string, filters: AnalyticsFilters, now: Date): Window {
  return {
    userId,
    from: rangeStart(filters.range, now) ?? null,
    to: now,
    mode: filters.mode ? MODE[filters.mode] : null,
  };
}

const round = (value: number | null, digits: number) =>
  value === null ? null : Number(value.toFixed(digits));

function toPeriodStats(row: PeriodRow): PeriodStats {
  return {
    tests: row.tests,
    averageWpm: round(row.avg_wpm, 1),
    averageRawWpm: round(row.avg_raw, 1),
    averageAccuracy: round(row.avg_accuracy, 2),
    averageConsistency: round(row.avg_consistency, 1),
    bestWpm: round(row.best_wpm, 1),
    typingSeconds: Math.round(Number(row.typing_ms ?? 0) / 1000),
  };
}

export async function getSummary(userId: string, range: AnalyticsRange): Promise<AnalyticsSummary> {
  const stats = toPeriodStats(
    await analyticsRepository.period(window(userId, { range }, new Date())),
  );
  return {
    range,
    tests: stats.tests,
    averageWpm: stats.averageWpm,
    averageAccuracy: stats.averageAccuracy,
    bestWpm: stats.bestWpm,
    typingSeconds: stats.typingSeconds,
  };
}

export async function getOverview(
  userId: string,
  filters: AnalyticsFilters,
  now = new Date(),
): Promise<AnalyticsOverview> {
  const current = window(userId, filters, now);
  const bucket = filters.range === "all" ? "week" : "day";
  const previousWindow: Window | null =
    current.from === null
      ? null
      : {
          ...current,
          to: current.from,
          from: new Date(current.from.getTime() - (now.getTime() - current.from.getTime())),
        };

  const timeZone = await analyticsRepository.timeZone(userId);
  const [period, previous, timeline, bands, recent] = await Promise.all([
    analyticsRepository.period(current),
    previousWindow ? analyticsRepository.period(previousWindow) : Promise.resolve(null),
    analyticsRepository.timeline(current, bucket, timeZone),
    analyticsRepository.consistencyBands(current),
    analyticsRepository.recentTests(current, ANALYTICS_RECENT_TESTS),
  ]);

  const tests = new Map(bands.map((band) => [band.band, band.tests]));
  return {
    range: filters.range,
    mode: filters.mode ?? null,
    current: toPeriodStats(period),
    previous: previous ? toPeriodStats(previous) : null,
    wpmPerWeek: round(usableTrend(period.wpm_per_week, period.tests, period.span_days), 2),
    bucket,
    timeline: timeline.map((point) => ({
      date: point.bucket.toISOString().slice(0, 10),
      tests: point.tests,
      averageWpm: Number(point.avg_wpm.toFixed(1)),
      averageRawWpm: Number(point.avg_raw.toFixed(1)),
      averageAccuracy: Number(point.avg_accuracy.toFixed(2)),
      averageConsistency: Number(point.avg_consistency.toFixed(1)),
    })),
    tests: recent.reverse().map((test) => ({
      at: test.at.toISOString(),
      wpm: Number(test.wpm.toFixed(1)),
      rawWpm: Number(test.raw_wpm.toFixed(1)),
      accuracy: Number(test.accuracy.toFixed(2)),
      consistency: Number(test.consistency.toFixed(1)),
      seconds: Math.round(test.duration_ms / 1000),
    })),
    characters: {
      correct: Number(period.correct ?? 0),
      incorrect: Number(period.incorrect ?? 0),
      extra: Number(period.extra ?? 0),
      missed: Number(period.missed ?? 0),
    },
    consistencyBands: [1, 2, 3, 4, 5].map((band) => ({
      from: (band - 1) * 20,
      to: band * 20,
      tests: tests.get(band) ?? 0,
    })),
  };
}

/** The speed each key cost over the measured tests, with the same estimate as one result's. */
export function toKeyImpact(rows: readonly KeyCostRow[]): KeyImpactSummary | null {
  const [first] = rows;
  if (!first) return null;
  const impact = wpmImpact(
    Object.fromEntries(
      rows.map((row) => [
        row.key,
        {
          presses: 0,
          errors: 0,
          totalLatencyMs: 0,
          slow: row.slow,
          wrong: row.wrong,
          slowMs: row.slow_ms,
          wrongMs: row.wrong_ms,
          lostChars: row.lost_chars,
        },
      ]),
    ),
    { wpm: first.wpm, durationMs: first.duration_ms },
  );
  return impact && { tests: first.tests, ...impact };
}

export async function getKeys(
  userId: string,
  filters: AnalyticsFilters,
  now = new Date(),
): Promise<AnalyticsKeys> {
  const scope = window(userId, filters, now);
  const [keys, bigrams, costs] = await Promise.all([
    analyticsRepository.stats(scope, "KEY", 1),
    analyticsRepository.stats(scope, "BIGRAM", MIN_BIGRAM_PRESSES),
    analyticsRepository.keyCosts(scope, KEY_COST_TESTS),
  ]);
  const pairs = bigrams.map(toKeyAnalytics);
  return {
    range: filters.range,
    mode: filters.mode ?? null,
    keys: keys.map(toKeyAnalytics).sort((a, b) => b.presses - a.presses),
    weakBigrams: weakest(pairs, 10, MIN_BIGRAM_PRESSES).filter((pair) => pair.errors > 0),
    slowBigrams: slowest(pairs, 10, MIN_BIGRAM_PRESSES),
    impact: toKeyImpact(costs),
  };
}

export async function getErrors(
  userId: string,
  filters: AnalyticsFilters,
  now = new Date(),
): Promise<AnalyticsErrors> {
  const mistakes = await analyticsRepository.recentMistakes(
    window(userId, filters, now),
    MISTAKES_ANALYSED,
  );
  return { range: filters.range, mode: filters.mode ?? null, ...aggregateMistakes(mistakes) };
}

export async function getPersonalBests(userId: string): Promise<PersonalBest[]> {
  const records = await analyticsRepository.personalBests(userId);
  return records.flatMap((record) => {
    const setup = testSetupSchema.safeParse(record.result.attempt.test.setup);
    if (!setup.success) return [];
    return [
      {
        configKey: record.configKey,
        label: describeSetup(setup.data),
        mode: setup.data.mode,
        wpm: record.result.wpm,
        accuracy: record.result.accuracy,
        achievedAt: record.result.createdAt.toISOString(),
        attemptId: record.result.attemptId,
      },
    ];
  });
}

/** Letter swaps first; whole-word slips fill the rest when there are few. */
function commonErrors(aggregate: ReturnType<typeof aggregateMistakes>) {
  return [...aggregate.substitutions, ...aggregate.wordPatterns].slice(0, 5);
}

/** A personal typing profile from the last 90 days, computed with the same rules as above. */
export async function getTypingDna(userId: string, now = new Date()): Promise<TypingDna> {
  const scope = window(userId, { range: DNA_RANGE }, now);
  const [period, keys, mistakes, records] = await Promise.all([
    analyticsRepository.period(scope),
    analyticsRepository.stats(scope, "KEY", MIN_KEY_PRESSES),
    analyticsRepository.recentMistakes(scope, MISTAKES_ANALYSED),
    analyticsRepository.records(userId, now),
  ]);
  const stats = toPeriodStats(period);
  const keyRows = keys.map(toKeyAnalytics);
  const wpmPerWeek = round(usableTrend(period.wpm_per_week, period.tests, period.span_days), 2);
  const minPresses = 20;
  return {
    tests: stats.tests,
    averageWpm: stats.averageWpm,
    averageAccuracy: stats.averageAccuracy,
    averageConsistency: stats.averageConsistency,
    bestWpm: stats.bestWpm,
    strongestKeys: strongest(keyRows, 5, minPresses),
    weakestKeys: weakest(keyRows, 5, minPresses).filter((key) => key.errors > 0),
    commonErrors: commonErrors(aggregateMistakes(mistakes, 5)),
    improvement: { direction: improvementDirection(wpmPerWeek), wpmPerWeek },
    records: {
      tests: records.tests,
      typingSeconds: Math.round(Number(records.typing_ms ?? 0) / 1000),
      bestWpm: round(records.best_wpm, 1),
      bestAccuracy: round(records.best_accuracy, 1),
      bestConsistency: round(records.best_consistency, 1),
      longestTestSeconds:
        records.longest_ms === null ? null : Math.round(records.longest_ms / 1000),
    },
    generatedAt: now.toISOString(),
  };
}
