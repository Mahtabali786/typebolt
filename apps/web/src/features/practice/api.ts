"use client";

import {
  coachReportSchema,
  performanceProfileSchema,
  practiceProgressSchema,
  practiceSessionSchema,
  type CoachReport,
  type PracticeMode,
} from "@typinglab/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { analyticsRoot } from "@/features/typing/api/results";
import { apiRequest } from "@/lib/api-client";

/**
 * Practice and coach data live under the analytics root key: a saved result (test or
 * drill) changes the profile, the progress and the coach's summary, and refreshes them all.
 */
export const practiceKeys = {
  profile: [...analyticsRoot, "practice", "profile"] as const,
  progress: [...analyticsRoot, "practice", "progress"] as const,
  coach: [...analyticsRoot, "coach"] as const,
};

const STALE_MS = 60_000;

/** Signed-in users only (`enabled`): visitors have no history to read. */
export function usePracticeProfile(enabled = true) {
  return useQuery({
    enabled,
    queryKey: practiceKeys.profile,
    queryFn: ({ signal }) => apiRequest("/practice/profile", performanceProfileSchema, { signal }),
    staleTime: STALE_MS,
  });
}

/** Signed-in users only (`enabled`): visitors have no history to read. */
export function usePracticeProgress(enabled = true) {
  return useQuery({
    enabled,
    queryKey: practiceKeys.progress,
    queryFn: ({ signal }) => apiRequest("/practice/progress", practiceProgressSchema, { signal }),
    staleTime: STALE_MS,
  });
}

/** A drill to start: a mode, and optionally the letters it should focus on. */
export interface DrillChoice {
  mode: PracticeMode;
  keys?: readonly string[] | undefined;
}

export function useStartPractice() {
  return useMutation({
    mutationFn: ({ mode, keys }: DrillChoice) =>
      apiRequest("/practice/sessions", practiceSessionSchema, {
        method: "POST",
        body: keys && keys.length > 0 ? { mode, keys } : { mode },
      }),
  });
}

/** Reading the coach never calls an AI provider; only `useRefreshCoach` can. */
export function useCoachReport() {
  return useQuery({
    queryKey: practiceKeys.coach,
    queryFn: ({ signal }) => apiRequest("/coach", coachReportSchema, { signal }),
    staleTime: STALE_MS,
  });
}

export function useRefreshCoach() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiRequest("/coach/refresh", coachReportSchema, { method: "POST" }),
    onSuccess: (report: CoachReport) => {
      queryClient.setQueryData(practiceKeys.coach, report);
    },
  });
}
