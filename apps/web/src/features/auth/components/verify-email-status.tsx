"use client";

import { emailTokenSchema } from "@typinglab/shared";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { errorMessage } from "@/lib/api-client";

import { useAuth, useVerifyEmail } from "../api";
import { AuthCard } from "./auth-card";
import { ResendVerificationButton } from "./resend-verification-button";

export function VerifyEmailStatus() {
  const token = useSearchParams().get("token") ?? "";
  const tokenValid = emailTokenSchema.safeParse(token).success;
  const verify = useVerifyEmail();
  const { isAuthenticated, user } = useAuth();
  const started = useRef(false);

  useEffect(() => {
    // Tokens are single use: guard against React strict-mode double effects.
    if (tokenValid && !started.current) {
      started.current = true;
      verify.mutate(token);
    }
  }, [token, tokenValid, verify]);

  if (tokenValid && (verify.isPending || verify.isIdle)) {
    return (
      <AuthCard title="Confirming your email">
        <p className="inline-flex items-center gap-2 text-sm text-fg-muted">
          <Spinner /> One moment…
        </p>
      </AuthCard>
    );
  }

  // Reopening an old link after confirming: nothing to fix, so don't offer a resend.
  if (verify.isSuccess || user?.emailVerified) {
    return (
      <AuthCard title="Email confirmed">
        <Alert tone="success">Thanks — your email address is verified.</Alert>
        <ButtonLink href={isAuthenticated ? "/settings/account" : "/login"} className="mt-6 w-full">
          {isAuthenticated ? "Go to your account" : "Sign in"}
        </ButtonLink>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="We couldn't confirm your email">
      <Alert tone="error">
        {tokenValid
          ? errorMessage(verify.error)
          : "The confirmation link is incomplete or malformed."}
      </Alert>
      <div className="mt-6">
        {isAuthenticated ? (
          <ResendVerificationButton />
        ) : (
          <ButtonLink href="/login?next=/settings/account" className="w-full">
            Sign in to request a new link
          </ButtonLink>
        )}
      </div>
    </AuthCard>
  );
}
