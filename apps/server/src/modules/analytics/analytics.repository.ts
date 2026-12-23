import { MIN_COUNTED_ACCURACY, MIN_COUNTED_WPM } from "@typinglab/shared";

import { Prisma, type TestMode } from "../../generated/prisma/client.js";
import { prisma } from "../../services/database.js";

/**
 * Analytics queries. Each one aggregates in PostgreSQL and returns a bounded number of rows,
 * so no query ever loads a user's whole history into the application:
 * - attempt queries use the (user_id, status, completed_at) index on typing_attempts;
 * - key queries read the daily key_performance aggregate (primary key prefix user_id, day);
 * - the error query reads a capped number of the most recent word mistakes.
 */

export interface Window {
  userId: string;
  from: Date | null;
  to: Date;
  mode: TestMode | null;
}

/**
 * Verified, completed regular tests of a user in a window, optionally for one mode. Flagged
 * results never count (a pasted or scripted run would distort every average). Practice drills
 * are excluded: their targets are deliberately off-pace (slow for accuracy, fast for speed),
 * so they would distort speed and accuracy trends. Their keystrokes still count in the key
 * statistics, which read key_performance.
 */
function attemptScope({ userId, from, to, mode }: Window): Prisma.Sql {
  return Prisma.sql`
    a.user_id = ${userId}::uuid
    AND a.context = 'TEST'
    AND a.status = 'COMPLETED'
    AND a.integrity_status = 'VERIFIED'
    AND a.completed_at < ${to}
    ${from ? Prisma.sql`AND a.completed_at >= ${from}` : Prisma.empty}
    ${mode ? Prisma.sql`AND t.mode = ${mode}::"TestMode"` : Prisma.empty}`;
}

const FROM_ATTEMPTS = Prisma.sql`
  FROM typing_attempts a
  JOIN typing_results r ON r.attempt_id = a.id
  JOIN typing_tests t ON t.id = a.test_id`;

export interface PeriodRow {
  tests: number;
  avg_wpm: number | null;
  avg_raw: number | null;
  avg_accuracy: number | null;
  avg_consistency: number | null;
  best_wpm: number | null;
  typing_ms: bigint | null;
  correct: bigint | null;
  incorrect: bigint | null;
  extra: bigint | null;
  missed: bigint | null;
  /** Least-squares slope of WPM per week of completion time. */
  wpm_per_week: number | null;
  span_days: number | null;
}

export interface RecentTestRow {
  at: Date;
  wpm: number;
  raw_wpm: number;
  accuracy: number;
  consistency: number;
  duration_ms: number;
}

export interface TimelineRow {
  bucket: Date;
  tests: number;
  avg_wpm: number;
  avg_raw: number;
  avg_accuracy: number;
  avg_consistency: number;
}

export interface StatRow {
  sequence: string;
  presses: number;
  errors: number;
  latency: bigint;
}

export interface KeyCostRow {
  key: string;
  slow: number;
  wrong: number;
  slow_ms: number;
  wrong_ms: number;
  lost_chars: number;
  tests: number;
  wpm: number;
  duration_ms: number;
}

export interface RecordsRow {
  tests: number;
  typing_ms: bigint | null;
  best_wpm: number | null;
  best_accuracy: number | null;
  best_consistency: number | null;
  longest_ms: number | null;
}

export const analyticsRepository = {
  /** All-time records over every verified regular test. */
  async records(userId: string, now: Date): Promise<RecordsRow> {
    const rows = await prisma.$queryRaw<RecordsRow[]>`
      SELECT count(*)::int AS tests, sum(r.duration_ms)::bigint AS typing_ms,
             max(r.wpm) AS best_wpm,
             max(r.accuracy) FILTER (WHERE r.correct_chars >= 100) AS best_accuracy,
             max(r.consistency) FILTER (WHERE r.duration_ms >= 15000) AS best_consistency,
             max(r.duration_ms)::int AS longest_ms
      ${FROM_ATTEMPTS}
      WHERE ${attemptScope({ userId, from: null, to: now, mode: null })}`;
    const row = rows[0];
    if (!row) throw new Error("Aggregate query returned no row");
    return row;
  },

  async period(window: Window): Promise<PeriodRow> {
    const rows = await prisma.$queryRaw<PeriodRow[]>`
      SELECT count(*)::int AS tests,
             avg(r.wpm) AS avg_wpm, avg(r.raw_wpm) AS avg_raw,
             avg(r.accuracy) AS avg_accuracy, avg(r.consistency) AS avg_consistency,
             max(r.wpm) AS best_wpm, sum(r.duration_ms)::bigint AS typing_ms,
             sum(r.correct_chars)::bigint AS correct, sum(r.incorrect_chars)::bigint AS incorrect,
             sum(r.extra_chars)::bigint AS extra, sum(r.missed_chars)::bigint AS missed,
             regr_slope(r.wpm, extract(epoch FROM a.completed_at) / 604800.0) AS wpm_per_week,
             extract(epoch FROM max(a.completed_at) - min(a.completed_at)) / 86400.0 AS span_days
      ${FROM_ATTEMPTS}
      WHERE ${attemptScope(window)}`;
    const row = rows[0];
    if (!row) throw new Error("Aggregate query returned no row");
    return row;
  },

  /** Averages per day or week, bucketed in the user's time zone. */
  timeline(window: Window, bucket: "day" | "week", timeZone: string): Promise<TimelineRow[]> {
    return prisma.$queryRaw<TimelineRow[]>`
      SELECT date_trunc(${bucket}, a.completed_at AT TIME ZONE ${timeZone})::date AS bucket,
             count(*)::int AS tests,
             avg(r.wpm) AS avg_wpm, avg(r.raw_wpm) AS avg_raw,
             avg(r.accuracy) AS avg_accuracy, avg(r.consistency) AS avg_consistency
      ${FROM_ATTEMPTS}
      WHERE ${attemptScope(window)}
      GROUP BY 1
      ORDER BY 1`;
  },

  /** The latest tests in the window, newest first. */
  recentTests(window: Window, limit: number): Promise<RecentTestRow[]> {
    return prisma.$queryRaw<RecentTestRow[]>`
      SELECT a.completed_at AS at, r.wpm, r.raw_wpm, r.accuracy, r.consistency,
             r.duration_ms
      ${FROM_ATTEMPTS}
      WHERE ${attemptScope(window)}
      ORDER BY a.completed_at DESC
      LIMIT ${limit}`;
  },

  /** Tests per consistency band of 20 points (band 1 = 0–20 … band 5 = 80–100). */
  consistencyBands(window: Window): Promise<{ band: number; tests: number }[]> {
    return prisma.$queryRaw<{ band: number; tests: number }[]>`
      SELECT least(width_bucket(r.consistency, 0, 100, 5), 5)::int AS band, count(*)::int AS tests
      ${FROM_ATTEMPTS}
      WHERE ${attemptScope(window)}
      GROUP BY 1`;
  },

  /** Summed key or letter-pair statistics from the daily aggregate. */
  stats(window: Window, kind: "KEY" | "BIGRAM", minPresses: number): Promise<StatRow[]> {
    const fromDay = window.from ? window.from.toISOString().slice(0, 10) : null;
    return prisma.$queryRaw<StatRow[]>`
      SELECT sequence, sum(presses)::int AS presses, sum(errors)::int AS errors,
             sum(total_latency_ms)::bigint AS latency
      FROM key_performance
      WHERE user_id = ${window.userId}::uuid
        AND kind = ${kind}::"KeyStatKind"
        ${fromDay ? Prisma.sql`AND day >= ${fromDay}::date` : Prisma.empty}
        ${window.mode ? Prisma.sql`AND mode = ${window.mode}::"TestMode"` : Prisma.empty}
      GROUP BY sequence
      HAVING sum(presses) >= ${minPresses}`;
  },

  /**
   * What each key cost, summed over the window's latest measured tests, with those tests'
   * count, average speed and total time on every row. Junk runs are left out, and results
   * from before the costs were recorded (their keys have no "slow").
   */
  keyCosts(window: Window, limit: number): Promise<KeyCostRow[]> {
    return prisma.$queryRaw<KeyCostRow[]>`
      WITH measured AS (
        SELECT r.key_stats, r.wpm, r.duration_ms
        ${FROM_ATTEMPTS}
        WHERE ${attemptScope(window)}
          AND r.wpm >= ${MIN_COUNTED_WPM} AND r.accuracy >= ${MIN_COUNTED_ACCURACY}
          AND jsonb_path_exists(r.key_stats, '$.*.slow')
        ORDER BY a.completed_at DESC
        LIMIT ${limit}
      ), totals AS (
        SELECT count(*)::int AS tests, avg(wpm)::float8 AS wpm,
               sum(duration_ms)::float8 AS duration_ms
        FROM measured
      )
      SELECT stat.key,
             coalesce(sum((stat.value ->> 'slow')::numeric), 0)::int AS slow,
             coalesce(sum((stat.value ->> 'wrong')::numeric), 0)::int AS wrong,
             coalesce(sum((stat.value ->> 'slowMs')::numeric), 0)::float8 AS slow_ms,
             coalesce(sum((stat.value ->> 'wrongMs')::numeric), 0)::float8 AS wrong_ms,
             coalesce(sum((stat.value ->> 'lostChars')::numeric), 0)::float8 AS lost_chars,
             totals.tests, totals.wpm, totals.duration_ms
      FROM measured CROSS JOIN totals, jsonb_each(measured.key_stats) AS stat
      GROUP BY stat.key, totals.tests, totals.wpm, totals.duration_ms`;
  },

  /**
   * The most recent word mistakes (capped). Reverse-typing tests are excluded: their words
   * are typed backwards, which would distort spelling patterns.
   */
  recentMistakes(window: Window, limit: number): Promise<{ expected: string; typed: string }[]> {
    return prisma.$queryRaw<{ expected: string; typed: string }[]>`
      SELECT e.expected_word AS expected, e.typed_word AS typed
      FROM typing_errors e
      JOIN typing_attempts a ON a.id = e.attempt_id
      JOIN typing_tests t ON t.id = a.test_id
      WHERE ${attemptScope(window)}
        AND coalesce(t.setup ->> 'challenge', 'standard') <> 'reverse'
      ORDER BY a.completed_at DESC
      LIMIT ${limit}`;
  },

  personalBests(userId: string) {
    return prisma.personalRecord.findMany({
      where: { userId },
      select: {
        configKey: true,
        result: {
          select: {
            attemptId: true,
            wpm: true,
            accuracy: true,
            createdAt: true,
            attempt: { select: { test: { select: { setup: true } } } },
          },
        },
      },
      orderBy: { result: { wpm: "desc" } },
    });
  },

  timeZone(userId: string) {
    return prisma.userPreferences
      .findUnique({ where: { userId }, select: { timeZone: true } })
      .then((row) => row?.timeZone ?? "UTC");
  },
};
