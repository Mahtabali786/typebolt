"use client";

import {
  addToTally,
  COURSE_SLUG,
  currentLevel,
  type CourseRun,
  type KeyTally,
  type LessonStatus,
} from "@typinglab/shared";
import { useMemo } from "react";

import { useAuth } from "@/features/auth/api";

import { useCourse, useCourseJournal } from "../../api";
import { locallyCompleted, statusesFrom, useLocalCourse } from "./course-store";

export interface CourseProgress {
  /** Still waiting for the session check or the server's progress. */
  loading: boolean;
  /** The server's progress couldn't be loaded (the device's is used instead). */
  error: unknown;
  signedIn: boolean;
  statuses: ReadonlyMap<string, LessonStatus>;
  completed: ReadonlySet<string>;
  /** Newest first. */
  runs: readonly CourseRun[];
  /** Practice and guided keys together. */
  keys: KeyTally;
  level: number;
}

/**
 * Where the learner stands in the touch-typing course. Signed in: lessons and runs from
 * the server, plus the guided-step keys from this device. Visitors: all from this device.
 */
export function useCourseProgress(): CourseProgress {
  const { isAuthenticated, isLoading } = useAuth();
  const local = useLocalCourse();
  const course = useCourse(COURSE_SLUG);
  const journal = useCourseJournal(COURSE_SLUG, isAuthenticated);

  return useMemo(() => {
    const fromServer = isAuthenticated && Boolean(course.data?.progress);
    let statuses: Map<string, LessonStatus>;
    if (fromServer && course.data) {
      statuses = new Map(course.data.lessons.map((lesson) => [lesson.slug, lesson.status]));
    } else {
      statuses = statusesFrom(locallyCompleted(local));
    }
    const completed = new Set(
      [...statuses].filter(([, status]) => status === "COMPLETED").map(([slug]) => slug),
    );
    const runs = fromServer ? (journal.data?.runs ?? []) : local.runs;
    const keys = addToTally(fromServer ? (journal.data?.keys ?? {}) : local.keys, local.guidedKeys);
    return {
      loading: isLoading || (isAuthenticated && (course.isPending || journal.isPending)),
      error: isAuthenticated ? (course.error ?? journal.error) : null,
      signedIn: isAuthenticated,
      statuses,
      completed,
      runs,
      keys,
      level: currentLevel(completed),
    };
  }, [
    isAuthenticated,
    isLoading,
    local,
    course.data,
    course.isPending,
    course.error,
    journal.data,
    journal.isPending,
    journal.error,
  ]);
}
