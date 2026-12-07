"use client";

import {
  adminAchievementSchema,
  adminChallengeSchema,
  adminCompetitionSchema,
  adminDashboardSchema,
  adminReportSchema,
  adminUserDetailSchema,
  adminUserSchema,
  auditLogEntrySchema,
  liveRoomSchema,
  platformSettingsSchema,
  type AchievementPatch,
  type ChallengeInput,
  type ChallengePatch,
  type ChangeRoleRequest,
  type PlatformSettingsPatch,
  type ResolveReportRequest,
  type SuspendUserRequest,
} from "@typinglab/shared";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryKey,
} from "@tanstack/react-query";
import { z } from "zod";

import { apiPage, apiRequest, apiSend } from "@/lib/api-client";

/** Query values as the list pages hold them; empty strings are left out of the request. */
export type ListQuery = Record<string, string | number | undefined>;

const clean = (query: ListQuery) =>
  Object.fromEntries(
    Object.entries(query).filter(([, value]) => value !== undefined && value !== ""),
  ) as Record<string, string | number>;

export const adminKeys = {
  root: ["admin"] as const,
  dashboard: ["admin", "dashboard"] as const,
  list: (resource: string, query: ListQuery) => ["admin", resource, "list", query] as const,
  user: (id: string) => ["admin", "users", "detail", id] as const,
  rooms: ["admin", "competitions", "live"] as const,
  achievements: ["admin", "achievements"] as const,
  settings: ["admin", "settings"] as const,
};

function usePage<T extends z.ZodType>(resource: string, path: string, schema: T, query: ListQuery) {
  return useQuery({
    queryKey: adminKeys.list(resource, query),
    queryFn: ({ signal }) => apiPage(path, schema, { query: clean(query), signal }),
    placeholderData: keepPreviousData,
  });
}

export const useDashboard = () =>
  useQuery({
    queryKey: adminKeys.dashboard,
    queryFn: ({ signal }) => apiRequest("/admin/dashboard", adminDashboardSchema, { signal }),
    refetchInterval: 60_000,
  });

export const useAdminUsers = (query: ListQuery) =>
  usePage("users", "/admin/users", adminUserSchema, query);

export const useAdminUser = (id: string) =>
  useQuery({
    queryKey: adminKeys.user(id),
    queryFn: ({ signal }) => apiRequest(`/admin/users/${id}`, adminUserDetailSchema, { signal }),
    retry: false,
  });

export const useReports = (query: ListQuery) =>
  usePage("reports", "/admin/reports", adminReportSchema, query);

export const useLiveRooms = () =>
  useQuery({
    queryKey: adminKeys.rooms,
    queryFn: ({ signal }) =>
      apiRequest("/admin/competitions/live", z.array(liveRoomSchema), { signal }),
    refetchInterval: 5_000,
  });

export const useCompetitions = (query: ListQuery) =>
  usePage("competitions", "/admin/competitions", adminCompetitionSchema, query);

export const useAdminAchievements = () =>
  useQuery({
    queryKey: adminKeys.achievements,
    queryFn: ({ signal }) =>
      apiRequest("/admin/achievements", z.array(adminAchievementSchema), { signal }),
  });

export const useChallenges = (query: ListQuery) =>
  usePage("challenges", "/admin/challenges", adminChallengeSchema, query);

export const usePlatformSettings = () =>
  useQuery({
    queryKey: adminKeys.settings,
    queryFn: ({ signal }) => apiRequest("/admin/settings", platformSettingsSchema, { signal }),
  });

export const useAuditLog = (query: ListQuery) =>
  usePage("audit", "/admin/audit-logs", auditLogEntrySchema, query);

/** A write that refreshes the given admin data (and the dashboard) when it settles. */
function useAdminMutation<V>(fn: (vars: V) => Promise<unknown>, refresh: QueryKey[]) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSettled: async () => {
      await Promise.all(
        [...refresh, adminKeys.dashboard].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      );
    },
  });
}

const post = (path: string, body: unknown, method: "POST" | "PATCH" = "POST") =>
  apiSend(path, { method, body });

export const useUserAction = (id: string) =>
  useAdminMutation(
    (
      action:
        | { kind: "suspend"; body: SuspendUserRequest }
        | { kind: "reactivate"; body: { reason: string } }
        | { kind: "role"; body: ChangeRoleRequest },
    ) => post(`/admin/users/${id}/${action.kind}`, action.body),
    [["admin", "users"]],
  );

export const useResolveReport = () =>
  useAdminMutation(
    ({ id, body }: { id: string; body: ResolveReportRequest }) =>
      post(`/admin/reports/${id}/resolve`, body),
    [["admin", "reports"]],
  );

export const useCancelRoom = () =>
  useAdminMutation(
    ({ code, reason }: { code: string; reason: string }) =>
      post(`/admin/competitions/live/${code}/cancel`, { reason }),
    [["admin", "competitions"]],
  );

export const useUpdateAchievement = () =>
  useAdminMutation(
    ({ id, patch }: { id: string; patch: AchievementPatch }) =>
      post(`/admin/achievements/${id}`, patch, "PATCH"),
    [adminKeys.achievements],
  );

export const useSaveChallenge = () =>
  useAdminMutation(
    (save: { id: null; body: ChallengeInput } | { id: string; body: ChallengePatch }) =>
      save.id === null
        ? post("/admin/challenges", save.body)
        : post(`/admin/challenges/${save.id}`, save.body, "PATCH"),
    [["admin", "challenges"]],
  );

export const useDeleteChallenge = () =>
  useAdminMutation(
    (id: string) => apiSend(`/admin/challenges/${id}`, { method: "DELETE" }),
    [["admin", "challenges"]],
  );

export const useUpdateSettings = () =>
  useAdminMutation(
    (patch: PlatformSettingsPatch) => post("/admin/settings", patch, "PATCH"),
    [adminKeys.settings, ["platform"]],
  );
