"use client";

import {
  addToTally,
  COURSE_LESSONS,
  courseRunSchema,
  keyTallySchema,
  type CourseRun,
  type KeyTally,
  type LessonStatus,
} from "@typinglab/shared";
import { useSyncExternalStore } from "react";
import { z } from "zod";

/**
 * The course on this device. Visitors keep everything here: finished lessons, practice
 * history and mistyped keys. Signed-in learners' runs and lessons live on the server; for
 * them this keeps only what the server never sees: the keys missed in guided steps, which
 * run in the browser alone.
 */

const STORAGE_KEY = "tl_academy_course";
/** Runs kept on the device (the journal on the server keeps 200). */
const KEEP_RUNS = 200;

const localCourseSchema = z.object({
  /** Practice stages passed, per lesson (visitors). */
  passed: z.record(z.string(), z.array(z.number().int())).catch({}),
  runs: z.array(courseRunSchema).catch([]),
  /** Keys from practice runs (visitors). */
  keys: keyTallySchema.catch({}),
  /** Keys from guided steps (everyone). */
  guidedKeys: keyTallySchema.catch({}),
});
export type LocalCourse = z.infer<typeof localCourseSchema>;

const EMPTY: LocalCourse = { passed: {}, runs: [], keys: {}, guidedKeys: {} };

let cache: LocalCourse | null = null;
const listeners = new Set<() => void>();

function read(): LocalCourse {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    cache = raw ? localCourseSchema.parse(JSON.parse(raw)) : EMPTY;
  } catch {
    cache = EMPTY;
  }
  return cache;
}

function write(next: LocalCourse): void {
  cache = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage off (private mode): progress lasts for this visit only.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return;
    cache = null;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** The device's course record (empty during server rendering). */
export function useLocalCourse(): LocalCourse {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

/** Lessons whose every practice stage has been passed. */
export function locallyCompleted(local: LocalCourse): Set<string> {
  return new Set(
    COURSE_LESSONS.filter((lesson) =>
      lesson.practice.every((_, stage) => local.passed[lesson.slug]?.includes(stage)),
    ).map((lesson) => lesson.slug),
  );
}

/** A visitor's practice run, with its key statistics. */
export function recordLocalRun(
  run: CourseRun,
  stats: Record<string, { presses: number; errors: number }>,
): void {
  const local = read();
  const passed = local.passed[run.lesson] ?? [];
  write({
    ...local,
    passed: {
      ...local.passed,
      [run.lesson]: run.passed && !passed.includes(run.stage) ? [...passed, run.stage] : passed,
    },
    runs: [run, ...local.runs].slice(0, KEEP_RUNS),
    keys: addToTally(local.keys, stats),
  });
}

/** Keys pressed in a guided step, and the ones missed. */
export function recordGuidedKeys(stats: Record<string, { presses: number; errors: number }>) {
  const local = read();
  write({ ...local, guidedKeys: addToTally(local.guidedKeys, stats) });
}

/** Lesson states in course order: each opens when the one before it is completed. */
export function statusesFrom(completed: ReadonlySet<string>): Map<string, LessonStatus> {
  const statuses = new Map<string, LessonStatus>();
  COURSE_LESSONS.forEach((lesson, index) => {
    const previous = COURSE_LESSONS[index - 1];
    statuses.set(
      lesson.slug,
      completed.has(lesson.slug)
        ? "COMPLETED"
        : !previous || completed.has(previous.slug)
          ? "AVAILABLE"
          : "LOCKED",
    );
  });
  return statuses;
}

/** Two tallies added together. */
export function mergeTallies(a: KeyTally, b: KeyTally): KeyTally {
  return addToTally(a, b);
}
