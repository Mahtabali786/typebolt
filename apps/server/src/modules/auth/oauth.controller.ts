import { API_PREFIX, OAUTH_PROVIDERS, type OAuthProvider } from "@typinglab/shared";
import type { Request, RequestHandler, Response } from "express";

import { env } from "../../config/env.js";
import { handle } from "../../utils/http/handler.js";
import { logger } from "../../utils/logger.js";
import {
  clearOAuthStateCookie,
  COOKIE_NAMES,
  readCookie,
  setAuthCookies,
  setOAuthStateCookie,
} from "./auth.cookies.js";
import { oauthProviders } from "./oauth.providers.js";
import {
  beginAuthorization,
  completeAuthorization,
  OAuthFailure,
  safeNext,
  type OAuthState,
} from "./oauth.service.js";

/** Where the provider sends the person back: on the web app's origin (it proxies /api). */
function redirectUri(provider: OAuthProvider): string {
  return new URL(`${API_PREFIX}/auth/oauth/${provider}/callback`, env.APP_URL).toString();
}

function providerOf(req: Request) {
  const name = req.params.provider;
  return typeof name === "string" && (OAUTH_PROVIDERS as readonly string[]).includes(name)
    ? oauthProviders.get(name as OAuthProvider)
    : undefined;
}

/** Back to the sign-in page with the reason, keeping where the person was headed. */
function failTo(res: Response, reason: string, next: string): void {
  const url = new URL("/login", env.APP_URL);
  url.searchParams.set("oauth", reason);
  if (next !== "/") url.searchParams.set("next", next);
  res.redirect(303, url.toString());
}

function readState(req: Request): OAuthState | null {
  const raw = readCookie(req, COOKIE_NAMES.oauth);
  if (!raw) return null;
  try {
    const value = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as Partial<OAuthState>;
    return typeof value.provider === "string" &&
      typeof value.state === "string" &&
      typeof value.verifier === "string"
      ? {
          provider: value.provider,
          state: value.state,
          verifier: value.verifier,
          next: safeNext(value.next),
        }
      : null;
  } catch {
    return null;
  }
}

const query = (req: Request, key: string): string | undefined => {
  const value = req.query[key];
  return typeof value === "string" ? value : undefined;
};

export const oauthController = {
  /** The providers with credentials here: the sign-in page shows a button for each. */
  providers: handle({}, () => ({
    providers: OAUTH_PROVIDERS.filter((provider) => oauthProviders.has(provider)),
  })),

  /** Leaves for the provider's consent screen. */
  start: ((req, res) => {
    const next = safeNext(query(req, "next"));
    const provider = providerOf(req);
    if (!provider) {
      failTo(res, "unavailable", next);
      return;
    }
    const { url, state } = beginAuthorization(provider, redirectUri(provider.id), next);
    setOAuthStateCookie(res, Buffer.from(JSON.stringify(state)).toString("base64url"));
    res.redirect(303, url);
  }) satisfies RequestHandler,

  /** The provider's answer: signs the person in and sends them on. */
  callback: (async (req, res) => {
    const saved = readState(req);
    clearOAuthStateCookie(res);
    const next = saved?.next ?? "/";
    const provider = providerOf(req);
    if (!provider) {
      failTo(res, "unavailable", next);
      return;
    }
    try {
      const result = await completeAuthorization(
        provider,
        { code: query(req, "code"), state: query(req, "state"), error: query(req, "error") },
        saved,
        redirectUri(provider.id),
        { userAgent: req.get("user-agent") ?? null, ipAddress: req.ip ?? null },
      );
      setAuthCookies(res, result.tokens);
      res.redirect(303, new URL(result.next, env.APP_URL).toString());
    } catch (error) {
      if (!(error instanceof OAuthFailure)) {
        logger.error("OAuth sign-in failed", {
          provider: provider.id,
          error: error instanceof Error ? error.message : String(error),
        });
      }
      failTo(res, error instanceof OAuthFailure ? error.reason : "failed", next);
    }
  }) satisfies RequestHandler,
};
