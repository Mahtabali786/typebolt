import { parseCookie } from "cookie";
import type { Request } from "express";

/** HTTP-only cookie carrying the access token (set by the auth flows in the next phase). */
export const ACCESS_TOKEN_COOKIE = "tl_access";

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
  const cookieHeader = req.get("cookie");
  if (!cookieHeader) return undefined;
  return parseCookie(cookieHeader)[ACCESS_TOKEN_COOKIE] ?? undefined;
}
