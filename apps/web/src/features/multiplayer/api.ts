"use client";

import {
  raceGhostSchema,
  raceSeasonSchema,
  raceUnlockStatsSchema,
  onlinePlayersSchema,
  publicRoomSummarySchema,
  raceHistoryItemSchema,
  raceLiveStatsSchema,
  racesPlayedSchema,
  raceResultSchema,
  type LanguageCode,
} from "@typinglab/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { useAuth } from "@/features/auth/api";
import { apiPage, apiRequest } from "@/lib/api-client";

export const raceKeys = {
  publicRooms: ["races", "public"] as const,
  live: ["races", "live"] as const,
  online: ["races", "online"] as const,
  played: ["races", "played"] as const,
  history: (page: number) => ["races", "history", page] as const,
  result: (id: string) => ["races", "result", id] as const,
};

/**
 * Open rooms and races under way for the lobby, refreshed every few seconds. `paused` holds
 * the list still (the pointer is on it, so a row doesn't move away from under a click).
 */
export function usePublicRooms(paused = false) {
  return useQuery({
    queryKey: raceKeys.publicRooms,
    queryFn: ({ signal }) =>
      apiRequest("/races/public", z.array(publicRoomSummarySchema), { signal }),
    refetchInterval: paused ? false : 3000,
  });
}

/** Everyone on the multiplayer pages and what they're doing (while the list is open). */
export function useOnlinePlayers(enabled: boolean) {
  return useQuery({
    queryKey: raceKeys.online,
    enabled,
    queryFn: ({ signal }) => apiRequest("/races/online", onlinePlayersSchema, { signal }),
    refetchInterval: enabled ? 5000 : false,
  });
}

/** Who is online, racing and waiting, for the lobby header. */
/** The player's race stats behind the colourways they can pick (signed in only). */
export function useRaceUnlocks(enabled: boolean) {
  return useQuery({
    queryKey: ["races", "unlocks"],
    enabled,
    queryFn: ({ signal }) => apiRequest("/races/unlocks", raceUnlockStatsSchema, { signal }),
    staleTime: 60_000,
  });
}

/** The ranked season now, and the player's rating in it (null rating before a first race). */
export function useRaceSeason() {
  return useQuery({
    queryKey: ["races", "season"],
    queryFn: ({ signal }) => apiRequest("/races/season", raceSeasonSchema.nullable(), { signal }),
    staleTime: 60_000,
  });
}

/** Players whose best run can be raced: friends first, then the fastest. */
export function useRaceGhosts(language: LanguageCode) {
  return useQuery({
    queryKey: ["races", "ghosts", language],
    queryFn: ({ signal }) =>
      apiRequest("/races/ghosts", z.array(raceGhostSchema), { query: { language }, signal }),
    staleTime: 60_000,
  });
}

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
