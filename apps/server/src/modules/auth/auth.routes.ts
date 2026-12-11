import { Router } from "express";

import { authController } from "./auth.controller.js";
import { authLimits } from "./auth.rate-limits.js";
import { oauthController } from "./oauth.controller.js";

export const authRoutes = Router()
  .get("/session", authController.session)
  .get("/socket-token", authController.socketToken)
  .get("/username-availability", authLimits.usernameCheck, authController.usernameAvailability)
  .post("/register", authLimits.register, authController.register)
  .post("/guest", authLimits.guest, authController.guest)
  .post("/login", authLimits.loginByIp, authLimits.loginByAccount, authController.login)
  .post("/refresh", authLimits.refresh, authController.refresh)
  .post("/logout", authController.logout)
  .post("/logout-all", authController.logoutEverywhere)
  .post("/email/verify", authLimits.verify, authController.verifyEmail)
  .post("/email/resend", authLimits.resendVerification, authController.resendVerification)
  .post(
    "/password/forgot",
    authLimits.forgotByIp,
    authLimits.forgotByEmail,
    authController.forgotPassword,
  )
  .post("/password/reset", authLimits.reset, authController.resetPassword)
  .post("/password/change", authLimits.changePassword, authController.changePassword)
  // Sign-in with Google, GitHub and Microsoft (OAuth 2.0, authorization code + PKCE).
  .get("/oauth/providers", oauthController.providers)
  .get("/oauth/:provider/start", authLimits.oauth, oauthController.start)
  .get("/oauth/:provider/callback", authLimits.oauth, oauthController.callback);
