import { Router } from "express";

import { authController } from "./auth.controller.js";
import { authLimits } from "./auth.rate-limits.js";

export const authRoutes = Router()
  .get("/session", authController.session)
  .get("/username-availability", authLimits.usernameCheck, authController.usernameAvailability)
  .post("/register", authLimits.register, authController.register)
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
  .post("/password/change", authLimits.changePassword, authController.changePassword);
