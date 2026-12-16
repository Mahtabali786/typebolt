"use client";

import {
  courseDetailSchema,
  courseJournalSchema,
  courseSummarySchema,
  lessonDetailSchema,
  lessonSessionSchema,
} from "@typinglab/shared";
import { useMutation, useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { useAuth } from "@/features/auth/api";
import { analyticsRoot } from "@/features/typing/api/results";
import { apiRequest } from "@/lib/api-client";

/**
 * Academy data. Progress-bearing queries live under the analytics root, so a saved
 * lesson refreshes them (see useInvalidateAnalytics).
 */
export const academyKeys = {
  courses: [...analyticsRoot, "academy", "courses"] as const,
  course: (slug: string) => [...analyticsRoot, "academy", "course", slug] as const,
  journal: (course: string) => [...analyticsRoot, "academy", "journal", course] as const,
  lesson: (course: string, lesson: string) =>
    [...analyticsRoot, "academy", "lesson", course, lesson] as const,
};

/**
 * Content with per-user progress waits for the session check, which also renews an expired
 * access cookie; otherwise a returning user's first request would be answered as a
 * visitor's. The viewer is part of the key, so signing in or out refetches.
 */
function useViewer() {
  const { isAuthenticated, isLoading } = useAuth();
  return { ready: !isLoading, viewer: isAuthenticated ? "user" : "visitor" } as const;
}

const PROGRESS_STALE_MS = 30_000;

export function useCourses() {
  const { ready, viewer } = useViewer();
  return useQuery({
    queryKey: [...academyKeys.courses, viewer],
    enabled: ready,
    queryFn: ({ signal }) => apiRequest("/courses", z.array(courseSummarySchema), { signal }),
    staleTime: PROGRESS_STALE_MS,
  });
}

export function useCourse(slug: string) {
  const { ready, viewer } = useViewer();
  return useQuery({
    queryKey: [...academyKeys.course(slug), viewer],
    enabled: ready,
    queryFn: ({ signal }) => apiRequest(`/courses/${slug}`, courseDetailSchema, { signal }),
    staleTime: PROGRESS_STALE_MS,
  });
}

export function useLesson(course: string, lesson: string) {
  const { ready, viewer } = useViewer();
  return useQuery({
    queryKey: [...academyKeys.lesson(course, lesson), viewer],
    enabled: ready,
    queryFn: ({ signal }) =>
      apiRequest(`/courses/${course}/lessons/${lesson}`, lessonDetailSchema, { signal }),
    staleTime: PROGRESS_STALE_MS,
  });
}

/** A signed-in learner's runs and mistyped keys in a course. */
export function useCourseJournal(course: string, enabled: boolean) {
  return useQuery({
    queryKey: academyKeys.journal(course),
    enabled,
    queryFn: ({ signal }) =>
      apiRequest(`/courses/${course}/journal`, courseJournalSchema, { signal }),
    staleTime: PROGRESS_STALE_MS,
  });
}

export function useStartExercise() {
  return useMutation({
    mutationFn: (exerciseId: string) =>
      apiRequest(`/courses/exercises/${exerciseId}/start`, lessonSessionSchema, {
        method: "POST",
      }),
  });
}
