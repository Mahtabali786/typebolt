"use client";

import {
  blockedUserSchema,
  friendRequestSchema,
  friendSchema,
  profileOverviewSchema,
  profileRaceSchema,
  publicProfileSchema,
  RELATIONSHIPS,
  type CreateReportRequest,
} from "@typinglab/shared";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";

import { useAuth } from "@/features/auth/api";
import { apiPage, apiRequest, apiSend } from "@/lib/api-client";

export const socialKeys = {
  root: ["social"] as const,
  friends: ["social", "friends"] as const,
  requests: ["social", "requests"] as const,
  blocked: ["social", "blocked"] as const,
  profile: (username: string) => ["social", "profile", username] as const,
  overview: (username: string) => ["social", "overview", username] as const,
  races: (username: string, page: number) => ["social", "races", username, page] as const,
};

export function useFriends() {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: socialKeys.friends,
    enabled: isAuthenticated,
    queryFn: ({ signal }) => apiRequest("/friends", z.array(friendSchema), { signal }),
  });
}

export function useFriendRequests() {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: socialKeys.requests,
    enabled: isAuthenticated,
    queryFn: ({ signal }) =>
      apiRequest("/friends/requests", z.array(friendRequestSchema), { signal }),
  });
}

export function useBlockedUsers() {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: socialKeys.blocked,
    enabled: isAuthenticated,
    queryFn: ({ signal }) => apiRequest("/blocks", z.array(blockedUserSchema), { signal }),
  });
}

export function usePublicProfile(username: string) {
  const { isLoading } = useAuth();
  return useQuery({
    queryKey: socialKeys.profile(username),
    enabled: !isLoading,
    queryFn: ({ signal }) => apiRequest(`/users/${username}`, publicProfileSchema, { signal }),
    retry: false,
  });
}

export function useProfileOverview(username: string) {
  const { isLoading } = useAuth();
  return useQuery({
    queryKey: socialKeys.overview(username),
    enabled: !isLoading,
    queryFn: ({ signal }) =>
      apiRequest(`/users/${username}/overview`, profileOverviewSchema, { signal }),
    retry: false,
  });
}

export function useProfileRaces(username: string, page: number) {
  const { isLoading } = useAuth();
  return useQuery({
    queryKey: socialKeys.races(username, page),
    enabled: !isLoading,
    queryFn: ({ signal }) =>
      apiPage(`/users/${username}/races`, profileRaceSchema, {
        query: { page, pageSize: 10 },
        signal,
      }),
    placeholderData: keepPreviousData,
    retry: false,
  });
}

/** Every relationship action (request, accept, decline, unfriend, block, unblock). */
export type SocialAction = "request" | "accept" | "decline" | "unfriend" | "block" | "unblock";

const relationshipResponse = z.object({ relationship: z.enum(RELATIONSHIPS) });

function perform(action: SocialAction, username: string): Promise<unknown> {
  const name = encodeURIComponent(username);
  switch (action) {
    case "request":
      return apiRequest("/friends/requests", relationshipResponse, {
        method: "POST",
        body: { username },
      });
    case "accept":
      return apiSend(`/friends/requests/${name}/accept`, { method: "POST" });
    case "decline":
      return apiSend(`/friends/requests/${name}`, { method: "DELETE" });
    case "unfriend":
      return apiSend(`/friends/${name}`, { method: "DELETE" });
    case "block":
      return apiSend("/blocks", { method: "POST", body: { username } });
    case "unblock":
      return apiSend(`/blocks/${name}`, { method: "DELETE" });
  }
}

export function useSocialAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ action, username }: { action: SocialAction; username: string }) =>
      perform(action, username),
    onSettled: () => queryClient.invalidateQueries({ queryKey: socialKeys.root }),
  });
}

export function useReport() {
  return useMutation({
    mutationFn: (report: CreateReportRequest) =>
      apiRequest("/reports", z.object({ reported: z.literal(true) }), {
        method: "POST",
        body: report,
      }),
  });
}
