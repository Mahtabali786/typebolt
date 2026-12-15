import {
  classifyWordError,
  ERROR_KINDS,
  type AnalyticsErrors,
  type ErrorKind,
  type KeyAnalytics,
} from "@typinglab/shared";

import type { StatRow } from "./analytics.repository.js";

/** Pure derivations used by the analytics service (unit-tested in isolation). */

export function toKeyAnalytics(row: StatRow): KeyAnalytics {
  return {
    key: row.sequence,
    presses: row.presses,
    errors: row.errors,
    accuracy: row.presses > 0 ? (100 * (row.presses - row.errors)) / row.presses : 0,
    averageLatencyMs: row.presses > 0 ? Number(row.latency) / row.presses : 0,
  };
}

const isTypeable = (key: KeyAnalytics) => key.key.trim() !== "";

/** Lowest accuracy first, then slowest. */
export function weakest(
  keys: readonly KeyAnalytics[],
  limit: number,
  minPresses: number,
): KeyAnalytics[] {
  return keys
    .filter((key) => isTypeable(key) && key.presses >= minPresses)
    .sort((a, b) => a.accuracy - b.accuracy || b.averageLatencyMs - a.averageLatencyMs)
    .slice(0, limit);
}

/** Highest accuracy first, then fastest. */
export function strongest(
  keys: readonly KeyAnalytics[],
  limit: number,
  minPresses: number,
): KeyAnalytics[] {
  return keys
    .filter((key) => isTypeable(key) && key.presses >= minPresses)
    .sort((a, b) => b.accuracy - a.accuracy || a.averageLatencyMs - b.averageLatencyMs)
    .slice(0, limit);
}

export function slowest(
  keys: readonly KeyAnalytics[],
  limit: number,
  minPresses: number,
): KeyAnalytics[] {
  return keys
    .filter((key) => isTypeable(key) && key.presses >= minPresses)
    .sort((a, b) => b.averageLatencyMs - a.averageLatencyMs)
    .slice(0, limit);
}

/** Aggregates word mistakes into error kinds, character substitutions and problem words. */
export function aggregateMistakes(
  mistakes: readonly { expected: string; typed: string }[],
  limit = 10,
): Pick<AnalyticsErrors, "analysed" | "kinds" | "substitutions" | "words" | "wordPatterns"> {
  const kinds = new Map<ErrorKind, number>(ERROR_KINDS.map((kind) => [kind, 0]));
  const substitutions = new Map<string, { expected: string; typed: string; count: number }>();
  const words = new Map<string, number>();
  const patterns = new Map<string, { expected: string; typed: string; count: number }>();

  for (const mistake of mistakes) {
    const analysis = classifyWordError(mistake.expected, mistake.typed);
    kinds.set(analysis.kind, (kinds.get(analysis.kind) ?? 0) + 1);
    for (const [expected, typed] of analysis.substitutions) {
      const id = `${expected}\u0000${typed}`;
      const entry = substitutions.get(id) ?? { expected, typed, count: 0 };
      entry.count++;
      substitutions.set(id, entry);
    }
    const word = mistake.expected.toLowerCase();
    words.set(word, (words.get(word) ?? 0) + 1);
    const typed = mistake.typed.toLowerCase();
    if (typed && typed !== word) {
      const id = `${word}\u0000${typed}`;
      const entry = patterns.get(id) ?? { expected: word, typed, count: 0 };
      entry.count++;
      patterns.set(id, entry);
    }
  }

  return {
    analysed: mistakes.length,
    kinds: [...kinds].map(([kind, count]) => ({ kind, count })).filter((entry) => entry.count > 0),
    substitutions: [...substitutions.values()].sort((a, b) => b.count - a.count).slice(0, limit),
    words: [...words]
      .map(([word, count]) => ({ word, count }))
      .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word))
      .slice(0, limit),
    wordPatterns: [...patterns.values()]
      .sort((a, b) => b.count - a.count || a.expected.localeCompare(b.expected))
      .slice(0, limit),
  };
}

/** A WPM trend needs enough tests over enough days to mean anything. */
export function usableTrend(
  slope: number | null,
  tests: number,
  spanDays: number | null,
): number | null {
  if (slope === null || tests < 5 || spanDays === null || spanDays < 2) return null;
  return slope;
}

/** ±0.5 WPM per week separates real change from noise. */
export function improvementDirection(
  wpmPerWeek: number | null,
): "improving" | "steady" | "declining" | "insufficient-data" {
  if (wpmPerWeek === null) return "insufficient-data";
  if (wpmPerWeek > 0.5) return "improving";
  if (wpmPerWeek < -0.5) return "declining";
  return "steady";
}
