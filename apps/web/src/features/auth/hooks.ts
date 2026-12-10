"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";

import { safeNextPath } from "@/lib/safe-redirect";

import { isSigningOut, useAuth } from "./api";

/** The validated `?next=` destination for after sign-in. */
export function useNextPath(): string {
  return safeNextPath(useSearchParams().get("next"));
}

/** Guest-only pages (sign in, sign up): leave as soon as a session is known to exist. */
export function useRedirectIfAuthenticated(): void {
  const { isAuthenticated, user } = useAuth();
  const router = useRouter();
  const next = useNextPath();
  // A guest racer may still sign in, or create an account (which keeps their races).
  const guest = user?.isGuest === true;
  useEffect(() => {
    if (isAuthenticated && !guest) router.replace(next);
  }, [isAuthenticated, guest, next, router]);
}

/** Protected pages: send signed-out visitors to sign in, then bring them back. */
export function useRequireAuth(): ReturnType<typeof useAuth> {
  const auth = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    if (!auth.isLoading && !auth.isAuthenticated && !isSigningOut()) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [auth.isLoading, auth.isAuthenticated, pathname, router]);
  return auth;
}
