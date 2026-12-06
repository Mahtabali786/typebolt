"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, type ReactNode } from "react";

import { markSignedOut, useSession } from "@/features/auth/api";
import { onSessionExpired } from "@/lib/api-client";

/**
 * Loads the session once for the whole app and reacts when a refresh fails mid-session
 * (revoked elsewhere, expired, or reuse detected): the cached identity is cleared, so
 * protected screens redirect to sign-in.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  useSession();

  useEffect(
    () =>
      onSessionExpired(() => {
        markSignedOut(queryClient);
      }),
    [queryClient],
  );

  return children;
}
