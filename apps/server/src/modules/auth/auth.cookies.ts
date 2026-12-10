import { API_PREFIX } from "@typinglab/shared";
import { parseCookie } from "cookie";
import type { CookieOptions, Request, Response } from "express";

import { env } from "../../config/env.js";

/**
 * Cookie policy
 * - Credentials (access + refresh) are HTTP-only, so page scripts can never read them.
 * - `Secure` follows COOKIE_SECURE (on in production). With it on, names use the
 *   `__Host-` prefix (host-only, Path=/) or `__Secure-` prefix, which browsers refuse to
 *   accept from subdomains or over HTTP — a defence against cookie injection.
 * - SameSite=Lax by default: the web app reaches the API same-site through its /api proxy.
 * - The refresh token is scoped to the auth routes, so it is sent only where it is used.
 */
const secure = env.COOKIE_SECURE;
const hostPrefix = secure ? "__Host-" : "";
const securePrefix = secure ? "__Secure-" : "";

export const COOKIE_NAMES = {
  access: `${hostPrefix}tl_access`,
  refresh: `${securePrefix}tl_refresh`,
  /** Non-secret marker that a session may exist; lets the web proxy gate pages without the token. */
  session: `${hostPrefix}tl_session`,
  csrf: `${hostPrefix}tl_csrf`,
  /** The provider sign-in in progress (state and PKCE verifier), for ten minutes. */
  oauth: `${hostPrefix}tl_oauth`,
} as const;

const REFRESH_PATH = `${API_PREFIX}/auth`;
const DAY_MS = 86_400_000;

const base: CookieOptions = { secure, sameSite: env.COOKIE_SAME_SITE, path: "/" };

export function readCookie(req: Request, name: string): string | undefined {
  const header = req.get("cookie");
  if (!header) return undefined;
  return parseCookie(header)[name] ?? undefined;
}

/**
 * Reads the access token from `Authorization: Bearer …` (API clients, tests) or the
 * HTTP-only cookie (browsers). The header wins when both are present.
 */
export function readAccessToken(req: Request): string | undefined {
  const header = req.get("authorization");
  if (header) {
    const [scheme, token] = header.split(" ");
    if (scheme?.toLowerCase() === "bearer" && token) return token;
  }
  return readCookie(req, COOKIE_NAMES.access);
}

export function readRefreshToken(req: Request): string | undefined {
  return readCookie(req, COOKIE_NAMES.refresh);
}

export interface IssuedTokens {
  accessToken: string;
  accessTtlSeconds: number;
  refreshToken: string;
  refreshExpiresAt: Date;
}

export function setAuthCookies(res: Response, tokens: IssuedTokens): void {
  res.cookie(COOKIE_NAMES.access, tokens.accessToken, {
    ...base,
    httpOnly: true,
    maxAge: tokens.accessTtlSeconds * 1000,
  });
  res.cookie(COOKIE_NAMES.refresh, tokens.refreshToken, {
    ...base,
    httpOnly: true,
    path: REFRESH_PATH,
    expires: tokens.refreshExpiresAt,
  });
  res.cookie(COOKIE_NAMES.session, "1", {
    ...base,
    httpOnly: true,
    expires: tokens.refreshExpiresAt,
  });
}

export function clearAuthCookies(res: Response): void {
  res.clearCookie(COOKIE_NAMES.access, { ...base, httpOnly: true });
  res.clearCookie(COOKIE_NAMES.refresh, { ...base, httpOnly: true, path: REFRESH_PATH });
  res.clearCookie(COOKIE_NAMES.session, { ...base, httpOnly: true });
}

/** Readable by page scripts on purpose: the double-submit CSRF token (not a credential). */
export function setCsrfCookie(res: Response, token: string): void {
  res.cookie(COOKIE_NAMES.csrf, token, { ...base, httpOnly: false, maxAge: 30 * DAY_MS });
}

export { DAY_MS };

const OAUTH_STATE_MS = 10 * 60_000;

/**
 * The provider sign-in in progress. Always SameSite=Lax: the browser must send it back on
 * the provider's redirect to the callback (a top-level GET from another site), even where
 * the session cookies are Strict.
 */
export function setOAuthStateCookie(res: Response, value: string): void {
  res.cookie(COOKIE_NAMES.oauth, value, {
    ...base,
    sameSite: "lax",
    httpOnly: true,
    maxAge: OAUTH_STATE_MS,
  });
}

export function clearOAuthStateCookie(res: Response): void {
  res.clearCookie(COOKIE_NAMES.oauth, { ...base, sameSite: "lax", httpOnly: true });
}
