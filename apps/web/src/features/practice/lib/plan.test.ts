import { planForKeys, type PracticeProgress, type TimelinePoint } from "@typinglab/shared";
import { describe, expect, it } from "vitest";

import { keysFromParam, listKeys, modePassRate, planDays, planSteps, speedSummary } from "./plan";

const point = (date: string, wpm: number, tests = 1): TimelinePoint => ({
  date,
  tests,
  averageWpm: wpm,
  averageRawWpm: wpm,
  averageAccuracy: 95,
  averageConsistency: 80,
});

const progress: PracticeProgress = {
  sessions: 10,
  passed: 7,
  modes: [
    {
      mode: "weak-keys",
      sessions: 10,
      passed: 7,
      nextLevel: 2,
      averageAccuracy: 94,
      lastPractisedAt: new Date(2026, 5, 9, 10).toISOString(),
    },
  ],
  comparison: null,
};

describe("practice plan helpers", () => {
  it("reads and names the focus keys", () => {
    expect(keysFromParam("BrlJ1b")).toEqual(["b", "r", "l", "j"]);
    expect(keysFromParam(null)).toEqual([]);
    expect(listKeys(["b", "r", "l", "j"])).toBe("B, R, L and J");
    expect(listKeys(["b"])).toBe("B");
  });

  it("plans drills for the keys, or the recommended modes", () => {
    const steps = planSteps(planForKeys(["b", "r"], [], []), undefined, "en");
    expect(steps[0]).toEqual({
      mode: "key-combinations",
      keys: ["b", "r"],
      minutes: 2,
      language: "en",
      title: "Key combinations",
    });
    expect(steps).toHaveLength(3);
    expect(planSteps(null, undefined).map((step) => step.mode)).toEqual(["accuracy", "speed"]);
  });

  it("works out each mode's pass rate", () => {
    expect(modePassRate(progress, "weak-keys")).toEqual({ rate: 0.7, sessions: 10 });
    expect(modePassRate(progress, "numbers")).toEqual({ rate: 0, sessions: 0 });
    expect(modePassRate(undefined, "numbers")).toEqual({ rate: 0, sessions: 0 });
  });

  it("summarises speed: latest, weighted average and trend", () => {
    expect(speedSummary([])).toEqual({ latest: null, average: null, trend: null });
    const summary = speedSummary([
      point("2026-06-01", 50, 1),
      point("2026-06-02", 60, 3),
      point("2026-06-03", 55, 1),
    ]);
    expect(summary.latest).toBe(55);
    expect(summary.average).toBeCloseTo(57);
    expect(summary.trend).toBeCloseTo(0.1);
  });

  it("lays the coach's plan out by day and ticks practised days", () => {
    const days = planDays(
      [
        { day: 2, focus: "Accuracy", mode: "accuracy", minutes: 5 },
        { day: 1, focus: "Drills", mode: "weak-keys", minutes: 5 },
      ],
      new Date(2026, 5, 8, 9).toISOString(),
      progress,
      new Date(2026, 5, 9, 12),
    );
    expect(days.map((day) => [day.day, day.done, day.today])).toEqual([
      [1, true, false],
      [2, false, true],
    ]);
  });
});
