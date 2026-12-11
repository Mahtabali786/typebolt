import { z } from "zod";

import { PASSWORD_RULES, RESERVED_USERNAMES, USERNAME_RULES } from "../constants/account.js";
import { USER_ROLES } from "../constants/enums.js";

// --- Field schemas (single source for API validation and web forms) -------------------

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "Email is too long")
  .pipe(z.email("Enter a valid email address"));

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(USERNAME_RULES.min, `At least ${USERNAME_RULES.min} characters`)
  .max(USERNAME_RULES.max, `At most ${USERNAME_RULES.max} characters`)
  .regex(USERNAME_RULES.pattern, "Use letters, digits and underscores only")
  .refine((value) => !RESERVED_USERNAMES.has(value), "This username is reserved");

export const passwordSchema = z
  .string()
  .min(PASSWORD_RULES.min, `Use at least ${PASSWORD_RULES.min} characters`)
  .max(PASSWORD_RULES.max, `Use at most ${PASSWORD_RULES.max} characters`)
  .refine((value) => value.trim().length > 0, "Password cannot be only spaces");

/** Opaque single-use token from an email link: 32 random bytes, base64url. */
export const emailTokenSchema = z
  .string()
  .regex(/^[A-Za-z0-9_-]{43}$/, "Invalid or malformed link");

// --- Requests --------------------------------------------------------------------------

export const registerRequestSchema = z.strictObject({
  email: emailSchema,
  username: usernameSchema,
  password: passwordSchema,
});
export type RegisterRequest = z.infer<typeof registerRequestSchema>;

export const loginRequestSchema = z.strictObject({
  /** Email or username. */
  identifier: z.string().trim().toLowerCase().min(1, "Enter your email or username").max(254),
  // Only bounded here: login must not reveal the password policy of an existing account.
  password: z.string().min(1, "Enter your password").max(PASSWORD_RULES.max),
});
export type LoginRequest = z.infer<typeof loginRequestSchema>;

export const forgotPasswordRequestSchema = z.strictObject({ email: emailSchema });
export type ForgotPasswordRequest = z.infer<typeof forgotPasswordRequestSchema>;

export const resetPasswordRequestSchema = z.strictObject({
  token: emailTokenSchema,
  password: passwordSchema,
});
export type ResetPasswordRequest = z.infer<typeof resetPasswordRequestSchema>;

export const verifyEmailRequestSchema = z.strictObject({ token: emailTokenSchema });

export const changePasswordRequestSchema = z
  .strictObject({
    currentPassword: z.string().min(1, "Enter your current password").max(PASSWORD_RULES.max),
    newPassword: passwordSchema,
  })
  .refine((value) => value.currentPassword !== value.newPassword, {
    path: ["newPassword"],
    error: "Choose a password different from the current one",
  });
export type ChangePasswordRequest = z.infer<typeof changePasswordRequestSchema>;

export const usernameAvailabilityQuerySchema = z.object({ username: z.string().max(64) });

// --- Responses -------------------------------------------------------------------------

export const usernameAvailabilitySchema = z.object({
  username: z.string(),
  available: z.boolean(),
  reason: z.enum(["taken", "invalid"]).nullable(),
  /** First validation message when `reason` is "invalid". */
  message: z.string().nullable(),
});
export type UsernameAvailability = z.infer<typeof usernameAvailabilitySchema>;

export const sessionUserSchema = z.object({
  id: z.uuid(),
  username: z.string(),
  displayName: z.string(),
  role: z.enum(USER_ROLES),
  /** A guest account: made on the spot to race, with a generated name and no sign-in. */
  isGuest: z.boolean(),
  emailVerified: z.boolean(),
  avatarUrl: z.string().nullable(),
  /** When the account was made (the email reminder waits a while before asking). */
  createdAt: z.string().optional(),
});
export type SessionUser = z.infer<typeof sessionUserSchema>;

export const authSessionSchema = z.object({
  authenticated: z.boolean(),
  user: sessionUserSchema.nullable(),
  /** Signed out right now, but a refresh cookie is present: the client should try a refresh. */
  canRefresh: z.boolean(),
});
export type AuthSession = z.infer<typeof authSessionSchema>;

/** Generic acknowledgement for flows that must not reveal whether an account exists. */
export const acceptedSchema = z.object({ accepted: z.literal(true) });

/** Sign-in providers (OAuth 2.0), in the order their buttons appear. */
export const OAUTH_PROVIDERS = ["google", "github", "microsoft"] as const;
export type OAuthProvider = (typeof OAUTH_PROVIDERS)[number];

/** Which providers this deployment has credentials for. */
export const oauthProvidersSchema = z.object({
  providers: z.array(z.enum(OAUTH_PROVIDERS)),
});
export type OAuthProviders = z.infer<typeof oauthProvidersSchema>;

/**
 * Why a provider sign-in came back without a session, as `?oauth=` on the sign-in page.
 * The page explains each in words; anything else reads as "failed".
 */
export const OAUTH_ERRORS = [
  "unavailable",
  "cancelled",
  "failed",
  "no_email",
  "email_in_use",
  "suspended",
  "closed",
] as const;
export type OAuthError = (typeof OAUTH_ERRORS)[number];
