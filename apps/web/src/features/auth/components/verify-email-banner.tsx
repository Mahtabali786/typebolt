"use client";

import { useAuth } from "../api";
import { ResendVerificationButtonInline } from "./resend-verification-inline";

/** Gentle reminder until the email address is confirmed. */
export function VerifyEmailBanner() {
  const { user } = useAuth();
  // A guest has no real address to confirm.
  if (!user || user.emailVerified || user.isGuest) return null;
  return (
    <div className="border-y border-accent/20 bg-accent-soft">
      <p className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-2 gap-y-1 px-6 py-2 text-sm">
        Confirm your email to secure your account and enable password resets.
        <ResendVerificationButtonInline />
      </p>
    </div>
  );
}
