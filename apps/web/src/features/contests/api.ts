"use client";

import {
  contestDetailSchema,
  contestSessionSchema,
  contestStatsSchema,
  contestSummarySchema,
  type ContestsQuery,
  type CreateContestRequest,
  type LanguageCode,
} from "@typinglab/shared";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAuth } from "@/features/auth/api";
import { apiPage, apiRequest } from "@/lib/api-client";

export type ContestSort =
  | "endsAt"
  | "-endsAt"
  | "startsAt"
  | "-startsAt"
  | "participants"
  | "-participants"
  | "finished"
  | "-finished";

export interface ContestListQuery {
  page: number;
  language: LanguageCode | "all";
  sort: ContestSort;
}

export const contestKeys = {
  all: ["contests"] as const,
  list: (query: ContestListQuery) => ["contests", "list", query] as const,
  stats: ["contests", "stats"] as const,
  scheduled: (kind: "daily" | "weekly", language: LanguageCode) =>
    ["contests", kind, language] as const,
  detail: (code: string, viewer: string) => ["contests", "detail", code, viewer] as const,
};

const PAGE_SIZE = 20;

/** Running public competitions, refreshed every half minute. */
export function useContests(query: ContestListQuery) {
  return useQuery({
    queryKey: contestKeys.list(query),
    queryFn: ({ signal }) =>
      apiPage("/contests", contestSummarySchema, {
        query: {
          page: query.page,
          pageSize: PAGE_SIZE,
          sort: query.sort,
          ...(query.language !== "all" && { language: query.language }),
        } satisfies Partial<Record<keyof ContestsQuery, string | number>>,
        signal,
      }),
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  });
}

/**
 * Today's daily race or this week's cup in a language (opened on the server the first time
 * anyone asks).
 */
export function useScheduledContest(kind: "daily" | "weekly", language: LanguageCode) {
  return useQuery({
    queryKey: contestKeys.scheduled(kind, language),
    queryFn: ({ signal }) =>
      apiRequest(`/contests/${kind}`, contestSummarySchema, { query: { language }, signal }),
    refetchInterval: 60_000,
  });
}

export function useContestStats() {
  return useQuery({
    queryKey: contestKeys.stats,
    queryFn: ({ signal }) => apiRequest("/contests/stats", contestStatsSchema, { signal }),
    refetchInterval: 60_000,
  });
}

/** One competition with its standings; keyed on the viewer so their own row follows sign-in. */
export function useContest(code: string) {
  const { isAuthenticated, isLoading } = useAuth();
  return useQuery({
    queryKey: contestKeys.detail(code, isAuthenticated ? "user" : "visitor"),
    enabled: !isLoading,
    queryFn: ({ signal }) => apiRequest(`/contests/${code}`, contestDetailSchema, { signal }),
    refetchInterval: 20_000,
  });
}

export function useCreateContest() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (request: CreateContestRequest) =>
      apiRequest("/contests", contestSummarySchema, { method: "POST", body: request }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: contestKeys.all });
    },
  });
}

export function useStartContest() {
  return useMutation({
    mutationFn: (code: string) =>
      apiRequest(`/contests/${code}/start`, contestSessionSchema, { method: "POST" }),
  });
}

/** After a submission: the standings, the list's counters and the stats change. */
export function useRefreshContests() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: contestKeys.all });
}
