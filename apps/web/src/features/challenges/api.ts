"use client";

import { challengeSessionSchema, currentChallengesSchema } from "@typinglab/shared";
import { useMutation, useQuery } from "@tanstack/react-query";

import { useAuth } from "@/features/auth/api";
import { analyticsRoot } from "@/features/typing/api/results";
import { apiRequest } from "@/lib/api-client";

/**
 * The running challenges. The query lives under the analytics root, so a saved result
 * refreshes the player's progress (see useInvalidateAnalytics). It waits for the session
 * check and keys on the viewer, so signing in or out refetches with or without progress.
 */
export function useCurrentChallenges() {
  const { isAuthenticated, isLoading } = useAuth();
  return useQuery({
    queryKey: [...analyticsRoot, "challenges", "current", isAuthenticated ? "user" : "visitor"],
    enabled: !isLoading,
    queryFn: ({ signal }) => apiRequest("/challenges/current", currentChallengesSchema, { signal }),
    staleTime: 30_000,
  });
}

export function useStartChallenge() {
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/challenges/${id}/start`, challengeSessionSchema, { method: "POST" }),
  });
}
