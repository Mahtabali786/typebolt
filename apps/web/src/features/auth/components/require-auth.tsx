"use client";

import type { ReactNode } from "react";

import { Spinner } from "@/components/ui/spinner";

import { useRequireAuth } from "../hooks";

/**
 * Client-side guard for protected screens. The edge proxy already redirects visitors with
 * no session cookie; this covers sessions that turn out to be revoked or expired.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useRequireAuth();
  if (isLoading || !isAuthenticated) {
    return (
      <div className="flex min-h-64 items-center justify-center text-fg-muted" aria-live="polite">
        <Spinner className="mr-2" /> Loading your account…
      </div>
    );
  }
  return children;
}
