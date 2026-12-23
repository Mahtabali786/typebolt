"use client";

import {
  acceptedSchema,
  authSessionSchema,
  usernameAvailabilitySchema,
  type AuthSession,
  type ChangePasswordRequest,
  type ForgotPasswordRequest,
  type LoginRequest,
  type RegisterRequest,
  type ResetPasswordRequest,
} from "@typinglab/shared";
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";

import { apiRequest, apiSend, refreshSession } from "@/lib/api-client";
import { track } from "@/lib/track";

export const authKeys = {
  session: ["auth", "session"] as const,
  username: (username: string) => ["auth", "username", username] as const,
};

const SIGNED_OUT: AuthSession = { authenticated: false, user: null, canRefresh: false };

/** Session, refreshing first when only the long-lived refresh cookie remains. */
async function fetchSession(): Promise<AuthSession> {
  const session = await apiRequest("/auth/session", authSessionSchema);
  if (!session.authenticated && session.canRefresh && (await refreshSession())) {
    return apiRequest("/auth/session", authSessionSchema);
  }
  return session;
}

export function useSession() {
  return useQuery({ queryKey: authKeys.session, queryFn: fetchSession, staleTime: 60_000 });
}

/** Convenience view of the session for components. */
export function useAuth() {
  const session = useSession();
  return {
    user: session.data?.user ?? null,
    isAuthenticated: session.data?.authenticated === true,
    isLoading: session.isPending,
  };
}

/** Swaps the cached identity and drops every other cached (per-user) query. */
export function setSession(queryClient: QueryClient, session: AuthSession): void {
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== "auth" });
  queryClient.setQueryData(authKeys.session, session);
}

export function markSignedOut(queryClient: QueryClient): void {
  setSession(queryClient, SIGNED_OUT);
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: LoginRequest) =>
      apiRequest("/auth/login", authSessionSchema, { method: "POST", body: input }),
    onSuccess: (session) => {
      setSession(queryClient, session);
    },
  });
}

/** Starts racing without an account: the server makes a guest with a generated name. */
export function useStartGuest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiRequest("/auth/guest", authSessionSchema, { method: "POST" }),
    onSuccess: (session) => {
      setSession(queryClient, session);
    },
  });
}

export function useRegister() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: RegisterRequest) =>
      apiRequest("/auth/register", authSessionSchema, { method: "POST", body: input }),
    onSuccess: (session) => {
      setSession(queryClient, session);
      track("sign_up", { method: "email" });
    },
  });
}

/**
 * Set while the user deliberately signs out, so protected pages don't bounce them to the
 * sign-in screen. Sign-out ends with a full page load, which also resets this flag.
 */
let signingOut = false;
export const isSigningOut = (): boolean => signingOut;

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiSend("/auth/logout", { method: "POST" }),
    onMutate: () => {
      signingOut = true;
    },
    onSettled: () => {
      markSignedOut(queryClient);
    },
  });
}

export function useLogoutEverywhere() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiSend("/auth/logout-all", { method: "POST" }),
    onSuccess: () => {
      markSignedOut(queryClient);
    },
  });
}

export function useForgotPassword() {
  return useMutation({
    mutationFn: (input: ForgotPasswordRequest) =>
      apiRequest("/auth/password/forgot", acceptedSchema, { method: "POST", body: input }),
  });
}

export function useResetPassword() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ResetPasswordRequest) =>
      apiRequest("/auth/password/reset", acceptedSchema, { method: "POST", body: input }),
    onSuccess: () => {
      markSignedOut(queryClient);
    },
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (input: ChangePasswordRequest) =>
      apiRequest("/auth/password/change", acceptedSchema, { method: "POST", body: input }),
  });
}

export function useVerifyEmail() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (token: string) =>
      apiRequest("/auth/email/verify", acceptedSchema, { method: "POST", body: { token } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: authKeys.session }),
  });
}

export function useResendVerification() {
  return useMutation({
    mutationFn: () => apiRequest("/auth/email/resend", acceptedSchema, { method: "POST" }),
  });
}

/** Debounced by the caller; only runs for plausible usernames. */
export function useUsernameAvailability(username: string) {
  return useQuery({
    queryKey: authKeys.username(username),
    queryFn: ({ signal }) =>
      apiRequest("/auth/username-availability", usernameAvailabilitySchema, {
        query: { username },
        signal,
      }),
    enabled: username.length >= 3,
    staleTime: 30_000,
  });
}
