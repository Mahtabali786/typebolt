"use client";

import { userAchievementSchema } from "@typinglab/shared";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { useAuth } from "@/features/auth/api";
import { apiRequest } from "@/lib/api-client";

export const achievementKeys = { mine: ["achievements", "me"] as const };

export function useMyAchievements() {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: achievementKeys.mine,
    enabled: isAuthenticated,
    queryFn: ({ signal }) =>
      apiRequest("/achievements/me", z.array(userAchievementSchema), { signal }),
  });
}
