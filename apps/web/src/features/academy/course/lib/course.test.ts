import { COURSE_LESSONS, fingerFor, type CourseRun } from "@typinglab/shared";
import { describe, expect, it } from "vitest";

import { statusesFrom } from "./course-store";
import { runsByDay, signed } from "./history";
import { guidance, reachOf } from "./reach";

const reach = (char: string) => {
  const located = fingerFor(char);
  if (!located) throw new Error(char);
  return reachOf(located);
};

describe("finger reaches", () => {
  it("doesn't move for home keys and space", () => {
    for (const key of "asdfjkl; ") expect(reach(key)).toEqual({ dx: 0, dy: 0 });
  });

  it("reaches up, down and sideways from the home key", () => {
    expect(reach("e").dy).toBe(-1);
    expect(reach("c").dy).toBe(1);
    expect(reach("3").dy).toBe(-2);
    // The rows are staggered: E sits a little left of D, C a little right.
    expect(reach("e").dx).toBeCloseTo(-0.25);
    expect(reach("c").dx).toBeCloseTo(0.5);
    expect(reach("g")).toEqual({ dx: 1, dy: 0 });
    expect(reach("h")).toEqual({ dx: -1, dy: 0 });
    expect(reach("y").dx).toBeLessThan(0);
  });

  it("explains each key in words", () => {
    expect(guidance("f")).toBe("Press F with your left index finger: it rests right there.");
    expect(guidance("e")).toBe(
      "Press E with your left middle finger: reach up from D, then come back.",
    );
    expect(guidance("G")).toContain("Hold the right Shift.");
    expect(guidance(" ")).toBe("Press the space bar with either thumb.");
    expect(guidance("é")).toBeNull();
  });
});

describe("course unlocking", () => {
  it("opens the first lesson, then each after the one before it is completed", () => {
    const [first, second, third] = COURSE_LESSONS;
    const none = statusesFrom(new Set());
    expect(none.get(first?.slug ?? "")).toBe("AVAILABLE");
    expect(none.get(second?.slug ?? "")).toBe("LOCKED");
    const some = statusesFrom(new Set([first?.slug ?? ""]));
    expect(some.get(first?.slug ?? "")).toBe("COMPLETED");
    expect(some.get(second?.slug ?? "")).toBe("AVAILABLE");
    expect(some.get(third?.slug ?? "")).toBe("LOCKED");
  });
});

describe("history", () => {
  const run = (at: string, wpm: number): CourseRun => ({
    lesson: "welcome",
    stage: 0,
    wpm,
    accuracy: 90,
    passed: true,
    at,
  });

  it("averages runs per day, oldest first", () => {
    const points = runsByDay([
      run("2026-12-02T10:00:00.000Z", 20),
      run("2026-12-01T10:00:00.000Z", 10),
      run("2026-12-02T12:00:00.000Z", 30),
    ]);
    expect(points.map((point) => [point.date, point.averageWpm, point.tests])).toEqual([
      ["2026-12-01", 10, 1],
      ["2026-12-02", 25, 2],
    ]);
  });

  it("signs changes", () => {
    expect(signed(3.24, 1)).toBe("+3.2");
    expect(signed(-1)).toBe("−1");
    expect(signed(0.001, 1)).toBe("0");
  });
});
