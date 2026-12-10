import type { OAuthProvider } from "@typinglab/shared";

import { env } from "../../config/env.js";
import type { AuthProvider } from "../../generated/prisma/client.js";

/** What a provider tells us about the person signing in. */
export interface OAuthProfile {
  /** The provider's stable ID for the person (never their email). */
  id: string;
  /** Lower-cased; null when the provider shares none. */
  email: string | null;
  /** The provider vouches that the person owns this email. */
  emailVerified: boolean;
  name: string | null;
  /** A handle the provider knows them by (GitHub login), a hint for their username. */
  handle: string | null;
}

export interface OAuthProviderConfig {
  id: OAuthProvider;
  /** The provider in the database. */
  dbProvider: AuthProvider;
  clientId: string;
  clientSecret: string;
  authorizeUrl: string;
  tokenUrl: string;
  scope: string;
  /** Extra authorize parameters. */
  authorizeParams?: Record<string, string>;
  fetchProfile: (accessToken: string) => Promise<OAuthProfile>;
}

const USER_AGENT = "TypeBolt";

async function getJson(url: string, accessToken: string, accept = "application/json") {
  const response = await fetch(url, {
    headers: { authorization: `Bearer ${accessToken}`, accept, "user-agent": USER_AGENT },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`${url} answered ${String(response.status)}`);
  const body: unknown = await response.json();
  return body;
}

const text = (value: unknown): string | null =>
  typeof value === "string" && value.trim() !== "" ? value.trim() : null;

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

/** OpenID Connect userinfo (Google, Microsoft). */
function fromUserInfo(info: Record<string, unknown>, emailVerified: boolean): OAuthProfile {
  const id = text(info.sub);
  if (!id) throw new Error("The provider sent no account ID");
  return {
    id,
    email: text(info.email)?.toLowerCase() ?? null,
    emailVerified,
    name: text(info.name),
    handle: null,
  };
}

/** The providers this deployment has credentials for, keyed by their URL name. */
function configure(): Map<OAuthProvider, OAuthProviderConfig> {
  const providers = new Map<OAuthProvider, OAuthProviderConfig>();

  if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) {
    providers.set("google", {
      id: "google",
      dbProvider: "GOOGLE",
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
      authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
      tokenUrl: "https://oauth2.googleapis.com/token",
      scope: "openid email profile",
      authorizeParams: { prompt: "select_account" },
      fetchProfile: async (token) => {
        const info = record(
          await getJson("https://openidconnect.googleapis.com/v1/userinfo", token),
        );
        return fromUserInfo(info, info.email_verified === true);
      },
    });
  }

  if (env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET) {
    providers.set("github", {
      id: "github",
      dbProvider: "GITHUB",
      clientId: env.GITHUB_CLIENT_ID,
      clientSecret: env.GITHUB_CLIENT_SECRET,
      authorizeUrl: "https://github.com/login/oauth/authorize",
      tokenUrl: "https://github.com/login/oauth/access_token",
      scope: "read:user user:email",
      fetchProfile: async (token) => {
        const accept = "application/vnd.github+json";
        const [userValue, emailsValue] = await Promise.all([
          getJson("https://api.github.com/user", token, accept),
          getJson("https://api.github.com/user/emails", token, accept),
        ]);
        const user = record(userValue);
        const id = typeof user.id === "number" ? String(user.id) : text(user.id);
        if (!id) throw new Error("GitHub sent no account ID");
        // The primary address, if GitHub has verified it; else any verified one.
        const emails = Array.isArray(emailsValue) ? emailsValue.map(record) : [];
        const verified = emails.filter((entry) => entry.verified === true);
        const chosen = verified.find((entry) => entry.primary === true) ?? verified[0];
        const email = text(chosen?.email)?.toLowerCase() ?? null;
        return {
          id,
          email,
          emailVerified: email !== null,
          name: text(user.name),
          handle: text(user.login),
        };
      },
    });
  }

  if (env.MICROSOFT_CLIENT_ID && env.MICROSOFT_CLIENT_SECRET) {
    const tenant = encodeURIComponent(env.MICROSOFT_TENANT);
    providers.set("microsoft", {
      id: "microsoft",
      dbProvider: "MICROSOFT",
      clientId: env.MICROSOFT_CLIENT_ID,
      clientSecret: env.MICROSOFT_CLIENT_SECRET,
      authorizeUrl: `https://login.microsoftonline.com/${tenant}/oauth2/v2.0/authorize`,
      tokenUrl: `https://login.microsoftonline.com/${tenant}/oauth2/v2.0/token`,
      scope: "openid email profile",
      authorizeParams: { prompt: "select_account", response_mode: "query" },
      // Microsoft doesn't say whether it verified the email (work tenants can set any), so
      // it is never trusted to sign in to an existing account by email alone.
      fetchProfile: async (token) =>
        fromUserInfo(
          record(await getJson("https://graph.microsoft.com/oidc/userinfo", token)),
          false,
        ),
    });
  }

  return providers;
}

export const oauthProviders = configure();
