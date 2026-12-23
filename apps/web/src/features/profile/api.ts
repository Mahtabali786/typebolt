"use client";

import {
  currentUserSchema,
  userPreferencesSchema,
  userSettingsSchema,
  type CurrentUser,
  type UpdateProfileRequest,
  type UpdateUserPreferencesRequest,
  type UpdateUserSettingsRequest,
  type UserPreferences,
  type UserSettings,
} from "@typinglab/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { authKeys } from "@/features/auth/api";
import { apiRequest } from "@/lib/api-client";

export const accountKeys = {
  me: ["account", "me"] as const,
  settings: ["account", "settings"] as const,
  preferences: ["account", "preferences"] as const,
};

export function useCurrentUser() {
  return useQuery({
    queryKey: accountKeys.me,
    queryFn: ({ signal }) => apiRequest("/users/me", currentUserSchema, { signal }),
  });
}

/** Profile and avatar changes also refresh the session (header name and avatar). */
function useAccountMutation<TInput>(request: (input: TInput) => Promise<CurrentUser>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: async (user) => {
      queryClient.setQueryData(accountKeys.me, user);
      await queryClient.invalidateQueries({ queryKey: authKeys.session });
    },
  });
}

export function useUpdateProfile() {
  return useAccountMutation((input: UpdateProfileRequest) =>
    apiRequest("/users/me/profile", currentUserSchema, { method: "PATCH", body: input }),
  );
}

export function useUploadAvatar() {
  return useAccountMutation((file: Blob) =>
    apiRequest("/users/me/avatar", currentUserSchema, { method: "PUT", body: file }),
  );
}

export function useRemoveAvatar() {
  return useAccountMutation(() =>
    apiRequest("/users/me/avatar", currentUserSchema, { method: "DELETE" }),
  );
}

/**
 * Auto-saving settings (the design's "Changes save automatically"): the cache updates
 * optimistically and rolls back if the server rejects the change.
 */
function useAutoSave<TData extends object, TInput extends object>(
  key: readonly string[],
  request: (input: TInput) => Promise<TData>,
  // Inputs are validated partials of TData (absent keys are never sent).
  merge: (previous: TData, input: TInput) => TData = (previous, input) => ({
    ...previous,
    ...(input as Partial<TData>),
  }),
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<TData>(key);
      if (previous) queryClient.setQueryData<TData>(key, merge(previous, input));
      return { previous };
    },
    onError: (_error, _input, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
    },
    onSuccess: (data) => {
      queryClient.setQueryData(key, data);
    },
  });
}

/** `enabled: false` skips the request (e.g. for signed-out visitors on the test page). */
export function useSettings({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: accountKeys.settings,
    queryFn: ({ signal }) => apiRequest("/users/me/settings", userSettingsSchema, { signal }),
    enabled,
  });
}

export function useUpdateSettings() {
  return useAutoSave<UserSettings, UpdateUserSettingsRequest>(
    accountKeys.settings,
    (input) =>
      apiRequest("/users/me/settings", userSettingsSchema, { method: "PATCH", body: input }),
    // `display` is a partial change merged into the stored document, as on the server.
    (previous, { display, ...rest }) => ({
      ...previous,
      ...(rest as Partial<UserSettings>),
      // A JSON body never carries undefined values: every present key is a real change.
      display: { ...previous.display, ...(display as Partial<UserSettings["display"]>) },
    }),
  );
}

export function usePreferences() {
  return useQuery({
    queryKey: accountKeys.preferences,
    queryFn: ({ signal }) => apiRequest("/users/me/preferences", userPreferencesSchema, { signal }),
  });
}

export function useUpdatePreferences() {
  return useAutoSave<UserPreferences, UpdateUserPreferencesRequest>(
    accountKeys.preferences,
    (input) =>
      apiRequest("/users/me/preferences", userPreferencesSchema, { method: "PATCH", body: input }),
  );
}
