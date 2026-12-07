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

export function usePracticeProfile() {
  return useQuery({
    queryKey: practiceKeys.profile,
    queryFn: ({ signal }) => apiRequest("/practice/profile", performanceProfileSchema, { signal }),
    staleTime: STALE_MS,
  });
}

export function usePracticeProgress() {
  return useQuery({
    queryKey: practiceKeys.progress,
    queryFn: ({ signal }) => apiRequest("/practice/progress", practiceProgressSchema, { signal }),
    staleTime: STALE_MS,
  });
}

export function useStartPractice() {
  return useMutation({
    mutationFn: (mode: PracticeMode) =>
      apiRequest("/practice/sessions", practiceSessionSchema, {
        method: "POST",
        body: { mode },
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
