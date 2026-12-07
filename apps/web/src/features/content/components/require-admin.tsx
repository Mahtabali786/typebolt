"use client";

import type { ReactNode } from "react";

import { useAuth } from "@/features/auth/api";
import { RequireAuth } from "@/features/auth/components/require-auth";

/**
 * Hides admin screens from other users. The API enforces the ADMIN role on every admin
 * endpoint; this only avoids showing a screen that could not load.
 */
export function RequireAdmin({ children }: { children: ReactNode }) {
  return (
    <RequireAuth>
      <AdminOnly>{children}</AdminOnly>
    </RequireAuth>
  );
}

function AdminOnly({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  if (user?.role !== "ADMIN") {
    return <p className="text-fg-muted">This page is only available to administrators.</p>;
  }
  return children;
}
