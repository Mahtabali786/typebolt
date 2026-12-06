import type { AnalyticsRange, AnalyticsSummary } from "@typinglab/shared";

import { analyticsRepository } from "./analytics.repository.js";

const RANGE_DAYS: Record<Exclude<AnalyticsRange, "all">, number> = {
  "7d": 7,
  "30d": 30,
  "90d": 90,
};
const DAY_MS = 86_400_000;

/** Start of a rolling window ending now; `undefined` for all time. */
export function rangeStart(range: AnalyticsRange, now: Date = new Date()): Date | undefined {
  return range === "all" ? undefined : new Date(now.getTime() - RANGE_DAYS[range] * DAY_MS);
}

const round = (value: number | null, digits: number): number | null =>
  value === null ? null : Number(value.toFixed(digits));

export async function getSummary(userId: string, range: AnalyticsRange): Promise<AnalyticsSummary> {
  const stats = await analyticsRepository.summarise(userId, rangeStart(range));
  return {
    range,
    tests: stats._count._all,
    averageWpm: round(stats._avg.wpm, 1),
    averageAccuracy: round(stats._avg.accuracy, 2),
    bestWpm: round(stats._max.wpm, 1),
    typingSeconds: Math.round((stats._sum.durationMs ?? 0) / 1000),
  };
}
