import { healthResponseSchema, platformSettingsSchema } from "@typinglab/shared";
import { useQuery } from "@tanstack/react-query";

import { apiRequest } from "@/lib/api-client";

export const systemKeys = {
  health: ["system", "health"] as const,
  /** Also refreshed by the admin settings page after a change. */
  platform: ["platform"] as const,
};

/** Public platform settings: the announcement and which features are switched on. */
export function usePlatform() {
  return useQuery({
    queryKey: systemKeys.platform,
    queryFn: ({ signal }) => apiRequest("/platform", platformSettingsSchema, { signal }),
    staleTime: 60_000,
  });
}

export function useHealthQuery() {
  return useQuery({
    queryKey: systemKeys.health,
    queryFn: ({ signal }) => apiRequest("/health", healthResponseSchema, { signal }),
    refetchInterval: 15_000,
    staleTime: 0,
  });
}
