"use client";

import {
  championsSchema,
  personalRankingSchema,
  raceBoardSchema,
  ratingBoardSchema,
  speedBoardSchema,
} from "@typinglab/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { useAuth } from "@/features/auth/api";
import { apiRequest } from "@/lib/api-client";

import { toQuery, type BoardFilters } from "./lib/filters";

/** Boards are recomputed by the server at most once a minute. */
const STALE_MS = 60_000;

export const leaderboardKeys = {
  board: (filters: BoardFilters, page: number, signedIn: boolean) =>
    ["leaderboards", filters, page, signedIn] as const,
  mine: ["leaderboards", "me"] as const,
  champions: ["leaderboards", "champions"] as const,
};

const SCHEMAS = { speed: speedBoardSchema, races: raceBoardSchema, rating: ratingBoardSchema };

export function useBoard(filters: BoardFilters, page: number) {
  const { isAuthenticated, isLoading } = useAuth();
  const schema: (typeof SCHEMAS)[keyof typeof SCHEMAS] = SCHEMAS[filters.board];
  return useQuery({
    queryKey: leaderboardKeys.board(filters, page, isAuthenticated),
    // "Your rank" depends on the session, so wait until it is known.
    enabled: !isLoading,
    queryFn: ({ signal }) =>
      apiRequest(`/leaderboards/${filters.board}`, schema, {
        query: { ...toQuery(filters), page, pageSize: 25 },
        signal,
      }),
    placeholderData: keepPreviousData,
    staleTime: STALE_MS,
  });
}

export function usePersonalRankings() {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: leaderboardKeys.mine,
    enabled: isAuthenticated,
    queryFn: ({ signal }) =>
      apiRequest("/leaderboards/me", z.array(personalRankingSchema), { signal }),
    staleTime: STALE_MS,
  });
}

/** Daily, weekly and monthly champions, tournament winners and the hall of fame. */
export function useChampions(enabled = true) {
  return useQuery({
    queryKey: leaderboardKeys.champions,
    enabled,
    queryFn: ({ signal }) => apiRequest("/leaderboards/champions", championsSchema, { signal }),
    staleTime: STALE_MS,
  });
}
