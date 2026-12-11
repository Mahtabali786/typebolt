import {
  changePasswordRequestSchema,
  forgotPasswordRequestSchema,
  loginRequestSchema,
  registerRequestSchema,
  resetPasswordRequestSchema,
  usernameAvailabilityQuerySchema,
  verifyEmailRequestSchema,
  type AuthSession,
} from "@typinglab/shared";
import type { Request, Response } from "express";

import { HttpError } from "../../utils/http-error.js";
import { handle } from "../../utils/http/handler.js";
import { startGuest } from "./auth.guest.js";
import {
  clearAuthCookies,
  readAccessToken,
  readRefreshToken,
  setAuthCookies,
} from "./auth.cookies.js";
import {
  changePassword,
  checkUsername,
  getSession,
  login,
  logout,
  logoutEverywhere,
  refresh,
  register,
  requestPasswordReset,
  resendVerification,
  resetPassword,
  verifyEmail,
  type AuthResult,
  type ClientMeta,
} from "./auth.service.js";

const ACCEPTED = { accepted: true } as const;

function clientMeta(req: Request): ClientMeta {
  return { userAgent: req.get("user-agent") ?? null, ipAddress: req.ip ?? null };
}

/** Puts the credentials in HTTP-only cookies; the body only describes the user. */
function signedIn(res: Response, result: AuthResult): AuthSession {
  setAuthCookies(res, result.tokens);
  return { authenticated: true, user: result.user, canRefresh: false };
}

export const authController = {
  session: handle({ auth: "optional" }, ({ auth, req }) =>
    getSession(auth, readRefreshToken(req) !== undefined),
  ),

  /**
   * The access token for the race connection. The socket server may live on another site
   * than the web app (e.g. *.onrender.com beside *.vercel.app), where the browser never
   * sends the web app's cookies; the page asks here, through its own same-origin /api
   * proxy, and hands the token over in the socket handshake. The token is the short-lived
   * access token the cookie already holds, passed on as it is: the handshake verifies it,
   * and an expired one fails there so the page renews the session and reconnects.
   */
  socketToken: handle({ auth: "optional" }, ({ req, res }) => {
    res.set("Cache-Control", "no-store");
    return { token: readAccessToken(req) ?? null };
  }),

  usernameAvailability: handle({ query: usernameAvailabilityQuerySchema }, ({ query }) =>
    checkUsername(query.username),
  ),

  register: handle(
    { body: registerRequestSchema, auth: "optional", status: 201 },
    async ({ body, auth, req, res }) => signedIn(res, await register(body, clientMeta(req), auth)),
  ),

  /** Signed out: start racing as a guest (a generated name, no password). */
  guest: handle({ auth: "optional", status: 201 }, async ({ auth, req, res }) => {
    if (auth) throw new HttpError("CONFLICT", "You're already signed in");
    return signedIn(res, await startGuest(clientMeta(req)));
  }),

  login: handle({ body: loginRequestSchema }, async ({ body, req, res }) =>
    signedIn(res, await login(body, clientMeta(req))),
  ),

  refresh: handle({}, async ({ req, res }) => {
    try {
      return signedIn(res, await refresh(readRefreshToken(req), clientMeta(req)));
    } catch (error) {
      clearAuthCookies(res);
      throw error;
    }
  }),

  logout: handle({}, async ({ req, res }) => {
    await logout(readRefreshToken(req));
    clearAuthCookies(res);
  }),

  logoutEverywhere: handle({ auth: "required" }, async ({ auth, res }) => {
    await logoutEverywhere(auth);
    clearAuthCookies(res);
  }),

  verifyEmail: handle({ body: verifyEmailRequestSchema }, async ({ body }) => {
    await verifyEmail(body.token);
    return ACCEPTED;
  }),

  resendVerification: handle({ auth: "required", status: 202 }, async ({ auth }) => {
    await resendVerification(auth);
    return ACCEPTED;
  }),

  forgotPassword: handle({ body: forgotPasswordRequestSchema, status: 202 }, async ({ body }) => {
    await requestPasswordReset(body.email);
    return ACCEPTED;
  }),

  resetPassword: handle({ body: resetPasswordRequestSchema }, async ({ body, res }) => {
    await resetPassword(body);
    clearAuthCookies(res);
    return ACCEPTED;
  }),

  changePassword: handle(
    { body: changePasswordRequestSchema, auth: "required" },
    async ({ body, auth }) => {
      await changePassword(auth, body);
      return ACCEPTED;
    },
  ),
};
