import { COURSE_LESSONS, COURSE_LEVELS, type CourseRun } from "@typinglab/shared";
import { describe, expect, it } from "vitest";

import {
  difficultyOf,
  formatMinutes,
  lessonMinutes,
  lessonState,
  minutesRemaining,
  pairs,
  practiceStreak,
  stageProgress,
} from "./journey";

const run = (at: string): CourseRun => ({
  lesson: "x",
  stage: 0,
  wpm: 20,
  accuracy: 95,
  passed: true,
  at,
});

describe("learning path helpers", () => {
  it("marks the next open lesson as current", () => {
    const [first, second, third] = COURSE_LESSONS;
    if (!first || !second || !third) throw new Error("course too short");
    const statuses = new Map([
      [first.slug, "COMPLETED" as const],
      [second.slug, "AVAILABLE" as const],
    ]);
    expect(lessonState(first, statuses, second.slug)).toBe("completed");
    expect(lessonState(second, statuses, second.slug)).toBe("current");
    expect(lessonState(third, statuses, second.slug)).toBe("locked");
  });

  it("estimates lesson and course time", () => {
    for (const lesson of COURSE_LESSONS) expect(lessonMinutes(lesson)).toBeGreaterThanOrEqual(5);
    const total = COURSE_LESSONS.reduce((sum, lesson) => sum + lessonMinutes(lesson), 0);
    expect(minutesRemaining(new Set())).toBe(total);
    expect(minutesRemaining(new Set(COURSE_LESSONS.map((lesson) => lesson.slug)))).toBe(0);
    expect(formatMinutes(45)).toBe("45 min");
    expect(formatMinutes(120)).toBe("2 h");
    expect(formatMinutes(130)).toBe("2 h 10 min");
  });

  it("names the difficulty by level", () => {
    expect([1, 2, 3, 4, 5, 6].map(difficultyOf)).toEqual([
      "Beginner",
      "Beginner",
      "Intermediate",
      "Intermediate",
      "Advanced",
      "Advanced",
    ]);
  });

  it("measures a stage's progress", () => {
    const level = COURSE_LEVELS[0];
    if (!level) throw new Error("no levels");
    const firstTwo = new Set(level.lessons.slice(0, 2).map((lesson) => lesson.slug));
    const progress = stageProgress(level, firstTwo);
    expect(progress.done).toBe(2);
    expect(progress.total).toBe(level.lessons.length);
    expect(progress.share).toBeCloseTo(2 / level.lessons.length);
  });

  it("counts practice days in a row", () => {
    const now = new Date(2026, 5, 10, 12);
    const at = (day: number) => new Date(2026, 5, day, 9).toISOString();
    expect(practiceStreak([], now)).toBe(0);
    expect(practiceStreak([run(at(10)), run(at(9)), run(at(8)), run(at(6))], now)).toBe(3);
    // Nothing yet today: the streak still counts up to yesterday.
    expect(practiceStreak([run(at(9)), run(at(8))], now)).toBe(2);
    expect(practiceStreak([run(at(7))], now)).toBe(0);
  });

  it("pairs lessons into rows", () => {
    expect(pairs([1, 2, 3])).toEqual([
      [1, 2],
      [3, undefined],
    ]);
  });
});
