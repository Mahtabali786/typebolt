import { STANDARD_BENCHMARKS, TARGET_WPM, type KeyReport } from "@typinglab/shared";
import { create } from "zustand";
import { persist } from "zustand/middleware";

export type BenchmarkMethod = "average" | "target" | "standard";
export type StandardId = (typeof STANDARD_BENCHMARKS)[number]["id"];

export interface BenchmarkChoice {
  method: BenchmarkMethod;
  targetWpm: number;
  standard: StandardId;
}

interface BenchmarkState extends BenchmarkChoice {
  choose: (choice: Partial<BenchmarkChoice>) => void;
}

/** The speed the visitor measures their keys against, remembered on this device. */
export const useBenchmark = create<BenchmarkState>()(
  persist(
    (set) => ({
      method: "average",
      targetWpm: 60,
      standard: "average",
      choose: (choice) => {
        set(choice);
      },
    }),
    // Read after mount (the dashboard), so the server and first client render match.
    { name: "typinglab:key-benchmark", version: 1, skipHydration: true },
  ),
);

export const clampTarget = (wpm: number) =>
  Math.min(TARGET_WPM.max, Math.max(TARGET_WPM.min, Math.round(wpm)));

/** The benchmark in wpm. Without tests to average, the average person's speed. */
export function benchmarkWpm(choice: BenchmarkChoice, report: KeyReport | undefined): number {
  if (choice.method === "target") return clampTarget(choice.targetWpm);
  const standard = choice.method === "standard" ? choice.standard : "average";
  const fallback = STANDARD_BENCHMARKS.find((level) => level.id === standard)?.wpm ?? 50;
  return choice.method === "average" && report?.averageWpm
    ? Math.max(10, Math.round(report.averageWpm))
    : fallback;
}
