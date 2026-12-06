import { APP_NAME } from "@typinglab/shared";

import { env } from "../../config/env.js";
import type { MailMessage } from "../../services/mailer.js";

/** Plain-text templates. Links point at the web app, which calls the API with the token. */

export function verificationEmail(to: string, token: string): MailMessage {
  const link = `${env.APP_URL}/verify-email?token=${token}`;
  return {
    to,
    subject: `Confirm your ${APP_NAME} email`,
    text: `Welcome to ${APP_NAME}!\n\nConfirm your email address:\n${link}\n\nThe link expires in 24 hours. If you didn't sign up, ignore this email.`,
  };
}

export function passwordResetEmail(to: string, token: string): MailMessage {
  const link = `${env.APP_URL}/reset-password?token=${token}`;
  return {
    to,
    subject: `Reset your ${APP_NAME} password`,
    text: `Someone asked to reset the password for this ${APP_NAME} account.\n\nChoose a new password:\n${link}\n\nThe link expires in 30 minutes and works once. If it wasn't you, ignore this email — your password stays the same.`,
  };
}

export function passwordChangedEmail(to: string): MailMessage {
  return {
    to,
    subject: `Your ${APP_NAME} password was changed`,
    text: `The password for your ${APP_NAME} account was just changed and other devices were signed out.\n\nIf this wasn't you, reset your password immediately at ${env.APP_URL}/forgot-password.`,
  };
}
