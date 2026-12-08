"use client";

import {
  publicRoomSummarySchema,
  raceHistoryItemSchema,
  raceLiveStatsSchema,
  racesPlayedSchema,
  raceResultSchema,
} from "@typinglab/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { useAuth } from "@/features/auth/api";
import { apiPage, apiRequest } from "@/lib/api-client";

export const raceKeys = {
  publicRooms: ["races", "public"] as const,
  live: ["races", "live"] as const,
  played: ["races", "played"] as const,
  history: (page: number) => ["races", "history", page] as const,
  result: (id: string) => ["races", "result", id] as const,
};

/** Open public rooms for the lobby, refreshed every few seconds. */
export function usePublicRooms() {
  return useQuery({
    queryKey: raceKeys.publicRooms,
    queryFn: ({ signal }) =>
      apiRequest("/races/public", z.array(publicRoomSummarySchema), { signal }),
    refetchInterval: 3000,
  });
}

/** Who is online, racing and waiting, for the lobby header. */
export function useRaceLiveStats() {
  return useQuery({
    queryKey: raceKeys.live,
    queryFn: ({ signal }) => apiRequest("/races/live", raceLiveStatsSchema, { signal }),
    refetchInterval: 5000,
  });
}

export function useRaceHistory(page: number) {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: raceKeys.history(page),
    enabled: isAuthenticated,
    queryFn: ({ signal }) =>
      apiPage("/races/history", raceHistoryItemSchema, { query: { page, pageSize: 20 }, signal }),
    placeholderData: keepPreviousData,
  });
}

export function useRaceResult(competitionId: string) {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: raceKeys.result(competitionId),
    enabled: isAuthenticated,
    queryFn: ({ signal }) =>
      apiRequest(`/races/results/${competitionId}`, raceResultSchema, { signal }),
  });
}

/** Finished races per language (the server caches it for a minute). */
export function useRacesPlayed() {
  return useQuery({
    queryKey: raceKeys.played,
    queryFn: ({ signal }) => apiRequest("/races/played", racesPlayedSchema, { signal }),
    refetchInterval: 60_000,
  });
}
