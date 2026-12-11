"use client";

import { tournamentSummarySchema, type TournamentSummary } from "@typinglab/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiRequest } from "@/lib/api-client";

export const tournamentKeys = {
  weekly: ["tournaments", "weekly"] as const,
  one: (slug: string) => ["tournaments", slug] as const,
};

/** Polled while something is happening: starting soon, or under way. */
function refreshEvery(data: TournamentSummary | undefined): number | false {
  if (!data) return false;
  if (data.status === "IN_PROGRESS") return 4000;
  const untilStart = Date.parse(data.startsAt) - Date.now();
  return data.status === "REGISTRATION" && untilStart < 10 * 60_000 ? 5000 : 60_000;
}

export function useWeeklyTournament() {
  return useQuery({
    queryKey: tournamentKeys.weekly,
    queryFn: ({ signal }) => apiRequest("/tournaments/weekly", tournamentSummarySchema, { signal }),
    refetchInterval: (query) => refreshEvery(query.state.data),
  });
}

export function useTournament(slug: string) {
  return useQuery({
    queryKey: tournamentKeys.one(slug),
    queryFn: ({ signal }) =>
      apiRequest(`/tournaments/${slug}`, tournamentSummarySchema, { signal }),
    refetchInterval: (query) => refreshEvery(query.state.data),
  });
}

/** Enter (or leave) a tournament before it starts. */
export function useTournamentEntry(slug: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (enter: boolean) =>
      apiRequest(`/tournaments/${slug}/entry`, tournamentSummarySchema, {
        method: enter ? "POST" : "DELETE",
      }),
    onSuccess: (data) => {
      client.setQueryData(tournamentKeys.one(slug), data);
      void client.invalidateQueries({ queryKey: tournamentKeys.weekly });
    },
  });
}
