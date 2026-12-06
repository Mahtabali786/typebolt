import { healthResponseSchema } from "@typinglab/shared";
import { useQuery } from "@tanstack/react-query";

import { apiRequest } from "@/lib/api-client";

export const systemKeys = {
  health: ["system", "health"] as const,
};

export function useHealthQuery() {
  return useQuery({
    queryKey: systemKeys.health,
    queryFn: ({ signal }) => apiRequest("/health", healthResponseSchema, { signal }),
    refetchInterval: 15_000,
    staleTime: 0,
  });
}
