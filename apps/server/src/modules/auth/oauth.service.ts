import { createHash } from "node:crypto";

import {
  DISPLAY_NAME_MAX,
  RESERVED_USERNAMES,
  USERNAME_RULES,
  type OAuthError,
} from "@typinglab/shared";

import { prisma } from "../../services/database.js";
import { generateToken } from "../../utils/crypto.js";
import { logger } from "../../utils/logger.js";
import { getPlatformSettings } from "../platform/platform.service.js";
import { authRepository, type AccountRow } from "./auth.repository.js";
import { issueTokens, toSessionUser, type AuthResult, type ClientMeta } from "./auth.service.js";
import type { OAuthProfile, OAuthProviderConfig } from "./oauth.providers.js";

/** A sign-in that ends on the sign-in page with a reason (`?oauth=`). */
export class OAuthFailure extends Error {
  constructor(
    readonly reason: OAuthError,
    message: string = reason,
  ) {
    super(message);
    this.name = "OAuthFailure";
  }
}

// --- The authorize request -----------------------------------------------------------------

/** What the browser keeps (in an HTTP-only cookie) between leaving for the provider and returning. */
export interface OAuthState {
  provider: string;
  state: string;
  verifier: string;
  next: string;
}

/** PKCE (RFC 7636): the challenge sent now, the verifier proved at the code exchange. */
function challengeOf(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}

/** Only paths on this site: "/x" yes; "//evil.com", "https://…" or "/\\x" no. */
export function safeNext(next: unknown): string {
  if (typeof next !== "string" || !next.startsWith("/") || next.startsWith("//")) return "/";
  // Backslashes (browsers read them as "/") and control characters (browsers drop them).
  for (let index = 0; index < next.length; index++) {
    const code = next.charCodeAt(index);
    if (code < 0x20 || code === 0x5c) return "/";
  }
  return next.slice(0, 512);
}

export function beginAuthorization(
  provider: OAuthProviderConfig,
  redirectUri: string,
  next: string,
): { url: string; state: OAuthState } {
  const state: OAuthState = {
    provider: provider.id,
    state: generateToken(),
    verifier: generateToken(),
    next: safeNext(next),
  };
  const url = new URL(provider.authorizeUrl);
  for (const [key, value] of Object.entries({
    client_id: provider.clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: provider.scope,
    state: state.state,
    code_challenge: challengeOf(state.verifier),
    code_challenge_method: "S256",
    ...provider.authorizeParams,
  })) {
    url.searchParams.set(key, value);
  }
  return { url: url.toString(), state };
}

// --- The callback ----------------------------------------------------------------------------

/** Trades the authorization code for the provider's access token. */
async function exchangeCode(
  provider: OAuthProviderConfig,
  code: string,
  verifier: string,
  redirectUri: string,
): Promise<string> {
  const response = await fetch(provider.tokenUrl, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      accept: "application/json",
      "user-agent": "TypeBolt",
    },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
      client_id: provider.clientId,
      client_secret: provider.clientSecret,
      code_verifier: verifier,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  const token = body.access_token;
  if (!response.ok || typeof token !== "string") {
    throw new Error(
      `Token exchange failed (${String(response.status)}): ${typeof body.error === "string" ? body.error : "no token"}`,
    );
  }
  return token;
}

/** A free username from the provider's handle, name or email, e.g. "ada_lovelace2". */
async function pickUsername(profile: OAuthProfile): Promise<string> {
  const seed = (profile.handle ?? profile.name ?? profile.email?.split("@")[0] ?? "typist")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, USERNAME_RULES.max - 4);
  const base =
    seed.length >= USERNAME_RULES.min && !RESERVED_USERNAMES.has(seed) ? seed : `typist_${seed}`;
  for (let attempt = 0; attempt < 20; attempt++) {
    const suffix = attempt === 0 ? "" : String(Math.floor(Math.random() * 9000) + 1000);
    const candidate = `${base.slice(0, USERNAME_RULES.max - suffix.length)}${suffix}`;
    if (!RESERVED_USERNAMES.has(candidate) && !(await authRepository.isUsernameTaken(candidate))) {
      return candidate;
    }
  }
  return `typist_${generateToken()
    .slice(0, 10)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "x")}`;
}

function usable(account: AccountRow): AccountRow {
  if (account.status === "SUSPENDED") throw new OAuthFailure("suspended");
  if (account.status === "DELETED") throw new OAuthFailure("failed", "Deleted account");
  return account;
}

/**
 * Finds or creates the account for a provider sign-in:
 * 1. The provider identity is already linked: that account.
 * 2. The provider vouches for an email that has an account: link it, then that account.
 *    (An email the provider doesn't vouch for is refused: it could be someone else's.)
 * 3. Otherwise a new account, with the email verified when the provider vouches for it.
 */
async function accountFor(provider: OAuthProviderConfig, profile: OAuthProfile) {
  const linked = await authRepository.findAccountByProvider(provider.dbProvider, profile.id);
  if (linked) return { account: usable(linked), created: false };

  if (!profile.email) throw new OAuthFailure("no_email");
  const existing = await authRepository.findAccountByEmail(profile.email);
  if (existing) {
    if (!profile.emailVerified) throw new OAuthFailure("email_in_use");
    usable(existing);
    await authRepository.linkProvider({
      userId: existing.id,
      provider: provider.dbProvider,
      providerAccountId: profile.id,
      providerEmail: profile.email,
    });
    // The provider has just proved the person owns this email.
    if (!existing.emailVerifiedAt) await authRepository.markEmailVerified(existing.id);
    return { account: existing, created: false };
  }

  if (!(await getPlatformSettings()).registrationOpen) throw new OAuthFailure("closed");
  const account = await authRepository.createOAuthAccount({
    email: profile.email,
    username: await pickUsername(profile),
    displayName: (profile.name ?? profile.handle ?? profile.email.split("@")[0] ?? "Typist").slice(
      0,
      DISPLAY_NAME_MAX,
    ),
    emailVerified: profile.emailVerified,
    provider: provider.dbProvider,
    providerAccountId: profile.id,
  });
  return { account, created: true };
}

/** The callback: checks the state, trades the code, and signs the person in. */
export async function completeAuthorization(
  provider: OAuthProviderConfig,
  input: { code: string | undefined; state: string | undefined; error: string | undefined },
  saved: OAuthState | null,
  redirectUri: string,
  meta: ClientMeta,
): Promise<AuthResult & { next: string; created: boolean }> {
  if (input.error) throw new OAuthFailure(input.error === "access_denied" ? "cancelled" : "failed");
  // The state must match what this browser sent: a callback started elsewhere is refused.
  if (saved?.provider !== provider.id || !input.state || input.state !== saved.state) {
    throw new OAuthFailure("failed", "State mismatch");
  }
  if (!input.code) throw new OAuthFailure("failed", "No code");

  let profile: OAuthProfile;
  try {
    const token = await exchangeCode(provider, input.code, saved.verifier, redirectUri);
    profile = await provider.fetchProfile(token);
  } catch (error) {
    logger.warn("OAuth sign-in failed at the provider", {
      provider: provider.id,
      error: error instanceof Error ? error.message : String(error),
    });
    throw new OAuthFailure("failed");
  }

  const { account, created } = await accountFor(provider, profile);
  const tokens = await issueTokens(account, meta, prisma);
  await authRepository.touchLastActive(account.id);
  const fresh = (await authRepository.findAccountById(account.id)) ?? account;
  return { user: toSessionUser(fresh), tokens, next: saved.next, created };
}
