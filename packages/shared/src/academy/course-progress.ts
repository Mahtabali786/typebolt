import { z } from "zod";

import { COURSE_LESSONS, COURSE_LEVELS } from "./course.js";
import { fingerFor, type Finger } from "./fingers.js";

/**
 * Progress through the touch-typing course: the practice history, the keys and fingers
 * that need work, and milestones. Signed-in learners' history comes from the server
 * (`GET /courses/:slug/journal`); visitors keep theirs on their device in the same shape.
 */

export const courseRunSchema = z.object({
  lesson: z.string(),
  /** Practice stage within the lesson (0-based). */
  stage: z.number().int().nonnegative(),
  wpm: z.number(),
  accuracy: z.number(),
  passed: z.boolean(),
  /** ISO time. */
  at: z.string(),
});
export type CourseRun = z.infer<typeof courseRunSchema>;

export const keyTallySchema = z.record(
  z.string(),
  z.object({ presses: z.number().nonnegative(), errors: z.number().nonnegative() }),
);
/** Presses and errors per expected character. */
export type KeyTally = z.infer<typeof keyTallySchema>;

export const courseJournalSchema = z.object({
  /** Newest first. */
  runs: z.array(courseRunSchema),
  keys: keyTallySchema,
});
export type CourseJournal = z.infer<typeof courseJournalSchema>;

/** Adds one run's key statistics to a tally (lowercased, so "R" counts for the R key). */
export function addToTally(
  tally: KeyTally,
  stats: Record<string, { presses: number; errors: number }>,
): KeyTally {
  const next: KeyTally = { ...tally };
  for (const [char, stat] of Object.entries(stats)) {
    if (char === " " || stat.presses <= 0) continue;
    const key = char.toLowerCase();
    const own = next[key] ?? { presses: 0, errors: 0 };
    next[key] = { presses: own.presses + stat.presses, errors: own.errors + stat.errors };
  }
  return next;
}

export interface WeakKey {
  key: string;
  presses: number;
  errors: number;
  /** Errors per press, 0–1. */
  rate: number;
  finger: Finger | null;
}

/** A key needs this many presses before its error rate means anything. */
const MIN_PRESSES = 6;

/** Keys with the highest error rates, worst first. */
export function weakKeys(tally: KeyTally, limit = 6): WeakKey[] {
  return Object.entries(tally)
    .filter(([, stat]) => stat.presses >= MIN_PRESSES && stat.errors > 0)
    .map(([key, stat]) => ({
      key,
      presses: stat.presses,
      errors: stat.errors,
      rate: stat.errors / stat.presses,
      finger: fingerFor(key)?.finger ?? null,
    }))
    .sort((a, b) => b.rate - a.rate || b.errors - a.errors)
    .slice(0, limit);
}

export interface FingerScore {
  finger: Finger;
  presses: number;
  errors: number;
  /** Errors per press, 0–1. */
  rate: number;
}

/** Error rate per finger, worst first (fingers with no presses are left out). */
export function fingerScores(tally: KeyTally): FingerScore[] {
  const totals = new Map<Finger, { presses: number; errors: number }>();
  for (const [key, stat] of Object.entries(tally)) {
    const finger = fingerFor(key)?.finger;
    if (!finger || finger === "thumb") continue;
    const total = totals.get(finger) ?? { presses: 0, errors: 0 };
    total.presses += stat.presses;
    total.errors += stat.errors;
    totals.set(finger, total);
  }
  return [...totals]
    .filter(([, total]) => total.presses > 0)
    .map(([finger, total]) => ({ finger, ...total, rate: total.errors / total.presses }))
    .sort((a, b) => b.rate - a.rate);
}

export interface Improvement {
  /** Average over the first and the latest runs (null with too few runs). */
  firstWpm: number | null;
  latestWpm: number | null;
  firstAccuracy: number | null;
  latestAccuracy: number | null;
  bestWpm: number | null;
}

const average = (values: number[]) =>
  values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length;

/** Speed and accuracy at the start of the history against the latest runs. */
export function improvement(runs: readonly CourseRun[], window = 5): Improvement {
  const oldestFirst = [...runs].sort((a, b) => a.at.localeCompare(b.at));
  const first = oldestFirst.slice(0, window);
  const latest = oldestFirst.length > window ? oldestFirst.slice(-window) : [];
  return {
    firstWpm: average(first.map((run) => run.wpm)),
    latestWpm: average(latest.map((run) => run.wpm)),
    firstAccuracy: average(first.map((run) => run.accuracy)),
    latestAccuracy: average(latest.map((run) => run.accuracy)),
    bestWpm: runs.length === 0 ? null : Math.max(...runs.map((run) => run.wpm)),
  };
}

export interface Milestone {
  id: string;
  title: string;
  description: string;
  achieved: boolean;
}

/** Course milestones, in the order they're usually reached. */
export function courseMilestones(
  completed: ReadonlySet<string>,
  runs: readonly CourseRun[],
): Milestone[] {
  const levelDone = (level: number) =>
    COURSE_LEVELS.find((item) => item.level === level)?.lessons.every((lesson) =>
      completed.has(lesson.slug),
    ) ?? false;
  const passed = runs.filter((run) => run.passed);
  const best = passed.reduce((top, run) => Math.max(top, run.wpm), 0);
  return [
    {
      id: "first-lesson",
      title: "First steps",
      description: "Complete your first lesson.",
      achieved: completed.size > 0,
    },
    {
      id: "home-row",
      title: "Home-row hero",
      description: "Finish home-row mastery.",
      achieved: levelDone(2),
    },
    {
      id: "upper-row",
      title: "Reaching up",
      description: "Finish the upper row.",
      achieved: levelDone(3),
    },
    {
      id: "all-letters",
      title: "Every letter",
      description: "Finish the bottom row.",
      achieved: levelDone(4),
    },
    {
      id: "flawless",
      title: "Flawless",
      description: "Pass an exercise with 100% accuracy.",
      achieved: passed.some((run) => run.accuracy >= 100),
    },
    {
      id: "wpm-20",
      title: "20 wpm",
      description: "Pass an exercise at 20 wpm.",
      achieved: best >= 20,
    },
    {
      id: "wpm-30",
      title: "30 wpm",
      description: "Pass an exercise at 30 wpm.",
      achieved: best >= 30,
    },
    {
      id: "dedicated",
      title: "Dedicated",
      description: "Finish 25 practice runs.",
      achieved: runs.length >= 25,
    },
    {
      id: "graduate",
      title: "Graduate",
      description: "Complete the whole course.",
      achieved: COURSE_LESSONS.every((lesson) => completed.has(lesson.slug)),
    },
  ];
}

/** The level a learner is on: the first with an unfinished lesson (the last once all are done). */
export function currentLevel(completed: ReadonlySet<string>): number {
  const open = COURSE_LESSONS.find((lesson) => !completed.has(lesson.slug));
  return open?.level ?? COURSE_LEVELS[COURSE_LEVELS.length - 1]?.level ?? 1;
}
