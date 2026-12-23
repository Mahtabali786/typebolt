import type { AnalyticsOverview } from "@typinglab/shared";

/** One point on a progress chart: a day's (or week's) average, or a single test. */
export interface ChartPoint {
  key: string;
  label: string;
  wpm: number;
  rawWpm: number;
  accuracy: number;
  consistency: number;
}

/** Below this many days (or weeks) with tests, charts plot every test instead. */
const MIN_BUCKETS = 3;

function testLabel(at: string, spansDays: boolean): string {
  const date = new Date(at);
  const time = date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  return spansDays
    ? `${date.toLocaleDateString(undefined, { day: "numeric", month: "short" })} ${time}`
    : time;
}

/**
 * The points a progress chart plots. With a few days of tests that is one average per day
 * (or week); with fewer, a line between two or three averages would be nearly straight and
 * hide how runs actually vary, so every test is plotted instead.
 */
export function chartPoints(
  overview: Pick<AnalyticsOverview, "timeline" | "tests">,
  bucketLabel: (date: string) => string,
): { points: ChartPoint[]; perTest: boolean } {
  if (overview.timeline.length >= MIN_BUCKETS || overview.tests.length < 2) {
    return {
      perTest: false,
      points: overview.timeline.map((point) => ({
        key: point.date,
        label: bucketLabel(point.date),
        wpm: point.averageWpm,
        rawWpm: point.averageRawWpm,
        accuracy: point.averageAccuracy,
        consistency: point.averageConsistency,
      })),
    };
  }
  const spansDays = overview.timeline.length > 1;
  return {
    perTest: true,
    points: overview.tests.map((test, index) => ({
      key: `${test.at}-${String(index)}`,
      label: testLabel(test.at, spansDays),
      wpm: test.wpm,
      rawWpm: test.rawWpm,
      accuracy: test.accuracy,
      consistency: test.consistency,
    })),
  };
}

/**
 * A small trend line's values: every recent test (so it shows the real ups and downs), or
 * the buckets when tests aren't available.
 */
export function sparkValues(
  overview: AnalyticsOverview,
  pick: (test: AnalyticsOverview["tests"][number]) => number,
  fallback: (point: AnalyticsOverview["timeline"][number]) => number,
): number[] {
  return overview.tests.length >= 2 ? overview.tests.map(pick) : overview.timeline.map(fallback);
}
