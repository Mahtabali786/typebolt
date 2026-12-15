"use client";

import {
  progressionSchema,
  showcaseSchema,
  userAchievementSchema,
  type ProgressionDto,
  type Showcase,
} from "@typinglab/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { z } from "zod";

import { useAuth } from "@/features/auth/api";
import { apiRequest } from "@/lib/api-client";

export const achievementKeys = {
  mine: ["achievements", "me"] as const,
  progression: ["achievements", "progression"] as const,
};

export function useMyAchievements() {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: achievementKeys.mine,
    enabled: isAuthenticated,
    queryFn: ({ signal }) =>
      apiRequest("/achievements/me", z.array(userAchievementSchema), { signal }),
  });
}

/** Level, achievements, streak and showcase of the signed-in player. */
export function useProgression() {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: achievementKeys.progression,
    enabled: isAuthenticated,
    queryFn: ({ signal }) => apiRequest("/achievements/progression", progressionSchema, { signal }),
  });
}

export function useSaveShowcase() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (showcase: Showcase) =>
      apiRequest("/achievements/showcase", showcaseSchema, { method: "PUT", body: showcase }),
    onSuccess: (showcase) => {
      queryClient.setQueryData<ProgressionDto>(achievementKeys.progression, (current) =>
        current ? { ...current, showcase } : current,
      );
      void queryClient.invalidateQueries({ queryKey: ["social"] });
    },
  });
}

/** After a result or race: the gallery's numbers are stale. */
export function useRefreshProgression() {
  const queryClient = useQueryClient();
  return useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ["achievements"] });
  }, [queryClient]);
}
