"use client";

import {
  API_PREFIX,
  OAUTH_ERRORS,
  OAUTH_PROVIDERS,
  oauthProvidersSchema,
  type OAuthError,
  type OAuthProvider,
} from "@typinglab/shared";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";

import { Alert } from "@/components/ui/alert";
import { apiRequest } from "@/lib/api-client";
import { cx } from "@/lib/cx";

const LABEL: Record<OAuthProvider, string> = {
  google: "Google",
  github: "GitHub",
  microsoft: "Microsoft",
};

/** Each provider's own mark, in its brand colours (GitHub's follows the text colour). */
const MARK: Record<OAuthProvider, ReactNode> = {
  google: (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-[18px]">
      <path
        fill="#4285F4"
        d="M23.5 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.45a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.57-5.17 3.57-8.81Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.96-1.07 7.94-2.92l-3.88-3c-1.08.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.29 14.28a7.2 7.2 0 0 1 0-4.56v-3.1H1.28a12 12 0 0 0 0 10.76l4.01-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44A11.5 11.5 0 0 0 12 0 12 12 0 0 0 1.28 6.62l4.01 3.1C6.23 6.88 8.88 4.77 12 4.77Z"
      />
    </svg>
  ),
  github: (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-[18px] fill-current">
      <path d="M12 .3a12 12 0 0 0-3.8 23.38c.6.12.83-.26.83-.57v-2.03c-3.34.73-4.04-1.6-4.04-1.6-.55-1.4-1.34-1.77-1.34-1.77-1.08-.74.09-.73.09-.73 1.2.09 1.84 1.24 1.84 1.24 1.07 1.83 2.8 1.3 3.49 1 .1-.78.42-1.31.76-1.61-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.13-.3-.54-1.52.11-3.18 0 0 1-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.28-1.55 3.29-1.23 3.29-1.23.66 1.66.25 2.88.12 3.18.77.84 1.24 1.91 1.24 3.22 0 4.61-2.81 5.62-5.48 5.92.43.37.81 1.1.81 2.22v3.29c0 .32.22.7.83.58A12 12 0 0 0 12 .3Z" />
    </svg>
  ),
  microsoft: (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-[18px]">
      <path fill="#F25022" d="M1 1h10.5v10.5H1z" />
      <path fill="#7FBA00" d="M12.5 1H23v10.5H12.5z" />
      <path fill="#00A4EF" d="M1 12.5h10.5V23H1z" />
      <path fill="#FFB900" d="M12.5 12.5H23V23H12.5z" />
    </svg>
  ),
};

const ERROR_TEXT: Record<OAuthError, string> = {
  unavailable: "That sign-in option isn't set up yet. Use your email and password instead.",
  cancelled: "Sign-in was cancelled. You can try again or use your email and password.",
  failed: "We couldn't sign you in with that account. Please try again.",
  no_email: "That account didn't share an email address, which we need to sign you in.",
  email_in_use:
    "An account with that email already exists. Sign in with your email and password instead.",
  suspended: "This account is suspended.",
  closed: "Sign-ups are closed at the moment. Existing accounts can still sign in.",
};

function useProviders() {
  return useQuery({
    queryKey: ["auth", "oauth-providers"],
    queryFn: () => apiRequest("/auth/oauth/providers", oauthProvidersSchema),
    staleTime: 10 * 60_000,
  });
}

/** Why a provider sign-in just came back without a session (`?oauth=` from the server). */
export function OAuthErrorNotice() {
  const reason = useSearchParams().get("oauth");
  if (!reason) return null;
  const known = (OAUTH_ERRORS as readonly string[]).includes(reason);
  return <Alert tone="error">{ERROR_TEXT[known ? (reason as OAuthError) : "failed"]}</Alert>;
}

/**
 * "Continue with Google / GitHub / Microsoft": plain links to the API, which takes the
 * visitor to the provider and back (OAuth 2.0 with PKCE) and sets the session itself.
 * Providers without credentials on the server are shown, disabled, only in development.
 */
export function OAuthButtons({ next, verb = "Continue" }: { next: string; verb?: string }) {
  const { data } = useProviders();
  const enabled = new Set(data?.providers ?? []);
  const shown = OAUTH_PROVIDERS.filter(
    (provider) => enabled.has(provider) || process.env.NODE_ENV === "development",
  );
  if (shown.length === 0) return null;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2.5">
        {shown.map((provider) => {
          const ready = enabled.has(provider);
          const href = `${API_PREFIX}/auth/oauth/${provider}/start?next=${encodeURIComponent(next)}`;
          return (
            <a
              key={provider}
              href={ready ? href : undefined}
              aria-disabled={!ready || undefined}
              title={
                ready
                  ? undefined
                  : `Add ${LABEL[provider]} credentials to the server to enable this`
              }
              className={cx(
                "relative flex h-11 items-center justify-center gap-3 rounded-lg border border-border bg-surface px-4 text-sm font-medium text-fg shadow-sm transition-colors",
                ready
                  ? "hover:border-fg-subtle hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  : "cursor-not-allowed opacity-50",
              )}
            >
              <span className="absolute left-4 flex items-center">{MARK[provider]}</span>
              {verb} with {LABEL[provider]}
            </a>
          );
        })}
      </div>
      <div className="flex items-center gap-3 text-xs text-fg-muted" aria-hidden="true">
        <span className="h-px flex-1 bg-border" />
        or with email
        <span className="h-px flex-1 bg-border" />
      </div>
    </div>
  );
}
