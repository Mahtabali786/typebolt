"use client";

import {
  analyticsErrorsSchema,
  analyticsKeysSchema,
  analyticsOverviewSchema,
  attemptSummarySchema,
  personalBestSchema,
  typingDnaSchema,
  type AnalyticsFilters,
} from "@typinglab/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { analyticsRoot } from "@/features/typing/api/results";
import { apiPage, apiRequest } from "@/lib/api-client";

/** Every analytics query lives under one root key, so a saved result refreshes them all. */
export const analyticsKeys = {
  overview: (filters: AnalyticsFilters) => [...analyticsRoot, "overview", filters] as const,
  keys: (filters: AnalyticsFilters) => [...analyticsRoot, "keys", filters] as const,
  errors: (filters: AnalyticsFilters) => [...analyticsRoot, "errors", filters] as const,
  personalBests: [...analyticsRoot, "personal-bests"] as const,
  dna: [...analyticsRoot, "dna"] as const,
  history: (page: number, mode: AnalyticsFilters["mode"]) =>
    [...analyticsRoot, "history", page, mode] as const,
};

const query = (filters: AnalyticsFilters) => ({ range: filters.range, mode: filters.mode });
const STALE_MS = 60_000;

export function useOverview(
  filters: AnalyticsFilters,
  { enabled = true }: { enabled?: boolean } = {},
) {
  return useQuery({
    enabled,
    queryKey: analyticsKeys.overview(filters),
    queryFn: ({ signal }) =>
      apiRequest("/analytics/overview", analyticsOverviewSchema, { query: query(filters), signal }),
    placeholderData: keepPreviousData,
    staleTime: STALE_MS,
  });
}

export function useKeyAnalytics(
  filters: AnalyticsFilters,
  { enabled = true }: { enabled?: boolean } = {},
) {
  return useQuery({
    enabled,
    queryKey: analyticsKeys.keys(filters),
    queryFn: ({ signal }) =>
      apiRequest("/analytics/keys", analyticsKeysSchema, { query: query(filters), signal }),
    placeholderData: keepPreviousData,
    staleTime: STALE_MS,
  });
}

export function useErrorAnalytics(filters: AnalyticsFilters) {
  return useQuery({
    queryKey: analyticsKeys.errors(filters),
    queryFn: ({ signal }) =>
      apiRequest("/analytics/errors", analyticsErrorsSchema, { query: query(filters), signal }),
    placeholderData: keepPreviousData,
    staleTime: STALE_MS,
  });
}

export function usePersonalBests({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    enabled,
    queryKey: analyticsKeys.personalBests,
    queryFn: ({ signal }) =>
      apiRequest("/analytics/personal-bests", z.array(personalBestSchema), { signal }),
    staleTime: STALE_MS,
  });
}

export function useTypingDna() {
  return useQuery({
    queryKey: analyticsKeys.dna,
    queryFn: ({ signal }) => apiRequest("/analytics/dna", typingDnaSchema, { signal }),
    staleTime: STALE_MS,
  });
}

const MODE_FILTER = {
  time: "TIME",
  words: "WORDS",
  paragraph: "QUOTE",
  code: "CODE",
  custom: "CUSTOM",
} as const;

/** Recent completed tests, one page at a time (never the whole history). */
export function useHistory(page: number, mode: AnalyticsFilters["mode"]) {
  return useQuery({
    queryKey: analyticsKeys.history(page, mode),
    queryFn: ({ signal }) =>
      apiPage("/typing/attempts", attemptSummarySchema, {
        query: {
          page,
          pageSize: 10,
          status: "COMPLETED",
          sort: "-startedAt",
          mode: mode ? MODE_FILTER[mode] : undefined,
        },
        signal,
      }),
    placeholderData: keepPreviousData,
    staleTime: STALE_MS,
  });
}
