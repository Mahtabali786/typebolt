import type { CourseRun, TimelinePoint } from "@typinglab/shared";

/** Runs grouped by day (UTC), oldest first, shaped for the speed trend chart. */
export function runsByDay(runs: readonly CourseRun[]): TimelinePoint[] {
  const days = new Map<string, CourseRun[]>();
  for (const run of runs) {
    const day = run.at.slice(0, 10);
    days.set(day, [...(days.get(day) ?? []), run]);
  }
  return [...days]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, items]) => {
      const mean = (pick: (run: CourseRun) => number) =>
        items.reduce((sum, run) => sum + pick(run), 0) / items.length;
      return {
        date,
        tests: items.length,
        averageWpm: mean((run) => run.wpm),
        averageRawWpm: mean((run) => run.wpm),
        averageAccuracy: mean((run) => run.accuracy),
        averageConsistency: 0,
      };
    });
}

/** "+3.2" / "−1.0" / "0" for a change. */
export function signed(value: number, digits = 0): string {
  const text = Math.abs(value).toFixed(digits);
  if (Number(text) === 0) return "0";
  return value > 0 ? `+${text}` : `−${text}`;
}
