import { randomUUID } from "node:crypto";

import type {
  AuthSession,
  ChangePasswordRequest,
  LoginRequest,
  RegisterRequest,
  ResetPasswordRequest,
  SessionUser,
  UsernameAvailability,
} from "@typinglab/shared";
import { usernameSchema } from "@typinglab/shared";

import { env } from "../../config/env.js";
import { prisma } from "../../services/database.js";
import { mailer } from "../../services/mailer.js";
import { hashPassword, verifyAgainstDummy, verifyPassword } from "../../services/password.js";
import type { AuthContext } from "../../types/auth.js";
import { generateToken, hashToken } from "../../utils/crypto.js";
import { getPlatformSettings } from "../platform/platform.service.js";
import { HttpError } from "../../utils/http-error.js";
import { logger } from "../../utils/logger.js";
import { DAY_MS, type IssuedTokens } from "./auth.cookies.js";
import { passwordChangedEmail, passwordResetEmail, verificationEmail } from "./auth.emails.js";
import { authRepository, type AccountRow } from "./auth.repository.js";
import { signAccessToken } from "./auth.tokens.js";

const VERIFY_EMAIL_TTL_MS = DAY_MS;
const PASSWORD_RESET_TTL_MS = 30 * 60_000;
/**
 * Two tabs refreshing at once both present the same refresh token; the second arrives after
 * the first rotated it. Within this window that is treated as benign, not as token theft.
 */
const ROTATION_GRACE_MS = 10_000;

export interface ClientMeta {
  userAgent: string | null;
  ipAddress: string | null;
}

export interface AuthResult {
  user: SessionUser;
  tokens: IssuedTokens;
}

type Db = Parameters<typeof authRepository.createSession>[1];

const invalidCredentials = () =>
  new HttpError("INVALID_CREDENTIALS", "Incorrect email, username or password");
const invalidLink = () =>
  new HttpError("BAD_REQUEST", "This link is invalid or has expired. Request a new one.");

export function toSessionUser(account: AccountRow): SessionUser {
  return {
    id: account.id,
    username: account.username,
    displayName: account.profile?.displayName ?? account.username,
    role: account.role,
    isGuest: account.isGuest,
    emailVerified: account.emailVerifiedAt !== null,
    avatarUrl: account.profile?.avatarUrl ?? null,
    createdAt: account.createdAt.toISOString(),
  };
}

/** Creates a refresh-token session (new family unless continuing one) and signs an access token. */
export async function issueTokens(
  account: Pick<AccountRow, "id" | "role">,
  meta: ClientMeta,
  db: Db = prisma,
  familyId: string = randomUUID(),
): Promise<IssuedTokens & { sessionId: string }> {
  const refreshToken = generateToken();
  const refreshExpiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * DAY_MS);
  const session = await authRepository.createSession(
    {
      userId: account.id,
      tokenHash: hashToken(refreshToken),
      familyId,
      expiresAt: refreshExpiresAt,
      userAgent: meta.userAgent?.slice(0, 255) ?? null,
      ipAddress: meta.ipAddress,
    },
    db,
  );
  const accessToken = await signAccessToken({
    userId: account.id,
    role: account.role,
    sessionId: session.id,
  });
  return {
    accessToken,
    accessTtlSeconds: env.ACCESS_TOKEN_TTL_SECONDS,
    refreshToken,
    refreshExpiresAt,
    sessionId: session.id,
  };
}

async function sendVerificationEmail(userId: string, email: string): Promise<void> {
  const token = generateToken();
  await authRepository.deleteUnusedEmailTokens(userId, "EMAIL_VERIFICATION");
  await authRepository.createEmailToken({
    userId,
    purpose: "EMAIL_VERIFICATION",
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + VERIFY_EMAIL_TTL_MS),
  });
  await mailer.send(verificationEmail(email, token));
}

// --- Registration & sign-in -----------------------------------------------------------------

/**
 * Creates an account. Someone signed in as a guest keeps their races: the guest account
 * itself becomes the new account (same id, sessions and history).
 */
export async function register(
  input: RegisterRequest,
  meta: ClientMeta,
  auth?: AuthContext,
): Promise<AuthResult> {
  if (!(await getPlatformSettings()).registrationOpen) {
    throw new HttpError("FORBIDDEN", "Sign-ups are closed at the moment. Please try again later.");
  }
  const taken = await authRepository.findTakenIdentity(input.email, input.username);
  if (taken) {
    throw new HttpError(
      "CONFLICT",
      taken === "email" ? "An account with this email already exists" : "This username is taken",
      [{ path: `body.${taken}`, message: taken === "email" ? "Already registered" : "Taken" }],
    );
  }

  const passwordHash = await hashPassword(input.password);
  const guest = auth ? await authRepository.findAccountById(auth.userId) : null;
  const { account, tokens } = await prisma.$transaction(async (tx) => {
    const details = { email: input.email, username: input.username, passwordHash };
    const created = guest?.isGuest
      ? await authRepository.claimGuestAccount(guest.id, details, tx)
      : await authRepository.createAccount(details, tx);
    return { account: created, tokens: await issueTokens(created, meta, tx) };
  });

  await sendVerificationEmail(account.id, account.email);
  return { user: toSessionUser(account), tokens };
}

export async function login(input: LoginRequest, meta: ClientMeta): Promise<AuthResult> {
  const account = input.identifier.includes("@")
    ? await authRepository.findAccountByEmail(input.identifier)
    : await authRepository.findAccountByUsername(input.identifier);

  if (!account?.passwordHash || account.status === "DELETED") {
    await verifyAgainstDummy(input.password);
    throw invalidCredentials();
  }
  if (!(await verifyPassword(account.passwordHash, input.password))) throw invalidCredentials();
  // Only reported after the password is proven, so it does not leak account state.
  if (account.status === "SUSPENDED") {
    throw new HttpError("FORBIDDEN", "This account is suspended");
  }

  const tokens = await issueTokens(account, meta);
  await authRepository.touchLastActive(account.id);
  return { user: toSessionUser(account), tokens };
}

/**
 * Refresh-token rotation with reuse detection. Every refresh replaces the token; presenting
 * a token that was already rotated (outside the grace window) means it was copied, so the
 * whole family — every token descended from that sign-in — is revoked.
 */
export async function refresh(
  refreshToken: string | undefined,
  meta: ClientMeta,
): Promise<AuthResult> {
  if (!refreshToken) throw new HttpError("UNAUTHORIZED", "No session");
  const session = await authRepository.findSessionByTokenHash(hashToken(refreshToken));
  if (!session) throw new HttpError("UNAUTHORIZED", "Session not found");

  const now = Date.now();
  if (session.revokedAt) {
    const benignRace =
      session.replacedById !== null && now - session.revokedAt.getTime() < ROTATION_GRACE_MS;
    if (!benignRace) {
      await authRepository.revokeFamily(session.familyId);
      logger.warn("Refresh token reuse detected; session family revoked", {
        userId: session.userId,
        familyId: session.familyId,
      });
      throw new HttpError("UNAUTHORIZED", "Session revoked");
    }
  }
  if (session.expiresAt.getTime() <= now) throw new HttpError("UNAUTHORIZED", "Session expired");
  if (session.user.status !== "ACTIVE") {
    await authRepository.revokeFamily(session.familyId);
    throw new HttpError("UNAUTHORIZED", "Session no longer valid");
  }

  const tokens = await prisma.$transaction(async (tx) => {
    const issued = await issueTokens(session.user, meta, tx, session.familyId);
    if (!session.revokedAt) await authRepository.markRotated(session.id, issued.sessionId, tx);
    return issued;
  });
  return { user: toSessionUser(session.user), tokens };
}

/** Ends this device's session family. Idempotent: unknown or missing tokens are ignored. */
export async function logout(refreshToken: string | undefined): Promise<void> {
  if (!refreshToken) return;
  const session = await authRepository.findSessionByTokenHash(hashToken(refreshToken));
  if (session) await authRepository.revokeFamily(session.familyId);
}

export async function logoutEverywhere(auth: AuthContext): Promise<void> {
  await authRepository.revokeAllForUser(auth.userId);
}

/**
 * The caller's session. A valid access token is not enough: the account must still exist
 * and be active, so suspended or deleted users read as signed out.
 */
export async function getSession(
  auth: AuthContext | undefined,
  hasRefreshCookie: boolean,
): Promise<AuthSession> {
  const signedOut = { authenticated: false, user: null, canRefresh: hasRefreshCookie };
  if (!auth) return signedOut;
  const account = await authRepository.findAccountById(auth.userId);
  if (account?.status !== "ACTIVE") return { ...signedOut, canRefresh: false };
  return { authenticated: true, user: toSessionUser(account), canRefresh: false };
}

export async function checkUsername(raw: string): Promise<UsernameAvailability> {
  const parsed = usernameSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      username: raw,
      available: false,
      reason: "invalid",
      message: parsed.error.issues[0]?.message ?? "Invalid username",
    };
  }
  const taken = await authRepository.isUsernameTaken(parsed.data);
  return {
    username: parsed.data,
    available: !taken,
    reason: taken ? "taken" : null,
    message: null,
  };
}

// --- Email verification ----------------------------------------------------------------------

export async function verifyEmail(token: string): Promise<void> {
  const record = await authRepository.findEmailToken(hashToken(token), "EMAIL_VERIFICATION");
  if (!record || record.consumedAt || record.expiresAt.getTime() <= Date.now()) throw invalidLink();
  await prisma.$transaction(async (tx) => {
    if (!(await authRepository.consumeEmailToken(record.id, tx))) throw invalidLink();
    await authRepository.markEmailVerified(record.userId, tx);
  });
}

export async function resendVerification(auth: AuthContext): Promise<void> {
  const account = await authRepository.findAccountById(auth.userId);
  if (account?.status !== "ACTIVE") throw HttpError.notFound("User");
  if (account.emailVerifiedAt) throw new HttpError("CONFLICT", "Email is already verified");
  // A guest's placeholder address never receives mail.
  if (account.isGuest) throw new HttpError("CONFLICT", "Create an account to add an email");
  await sendVerificationEmail(account.id, account.email);
}

// --- Password reset & change -------------------------------------------------------------------

/**
 * Always resolves the same way, whether or not the email belongs to an account, so the
 * endpoint cannot be used to discover registered addresses.
 */
export async function requestPasswordReset(email: string): Promise<void> {
  const account = await authRepository.findAccountByEmail(email);
  if (account?.status !== "ACTIVE") return;

  const token = generateToken();
  await authRepository.deleteUnusedEmailTokens(account.id, "PASSWORD_RESET");
  await authRepository.createEmailToken({
    userId: account.id,
    purpose: "PASSWORD_RESET",
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
  });
  await mailer.send(passwordResetEmail(account.email, token));
}

/** Sets a new password, signs out every device, and (since the link proves it) verifies the email. */
export async function resetPassword(input: ResetPasswordRequest): Promise<void> {
  const record = await authRepository.findEmailToken(hashToken(input.token), "PASSWORD_RESET");
  if (
    !record ||
    record.consumedAt ||
    record.expiresAt.getTime() <= Date.now() ||
    record.user.status !== "ACTIVE"
  ) {
    throw invalidLink();
  }

  const passwordHash = await hashPassword(input.password);
  await prisma.$transaction(async (tx) => {
    if (!(await authRepository.consumeEmailToken(record.id, tx))) throw invalidLink();
    await authRepository.updatePassword(record.userId, passwordHash, tx);
    await authRepository.deleteUnusedEmailTokens(record.userId, "PASSWORD_RESET", tx);
    await authRepository.revokeAllForUser(record.userId, undefined, tx);
    await authRepository.markEmailVerified(record.userId, tx);
  });
  await mailer.send(passwordChangedEmail(record.user.email));
}

/** Requires the current password; keeps this device signed in and signs out all others. */
export async function changePassword(
  auth: AuthContext,
  input: ChangePasswordRequest,
): Promise<void> {
  const account = await authRepository.findAccountById(auth.userId);
  if (account?.status !== "ACTIVE") throw HttpError.notFound("User");
  if (
    !account.passwordHash ||
    !(await verifyPassword(account.passwordHash, input.currentPassword))
  ) {
    throw new HttpError("VALIDATION_FAILED", "Request validation failed", [
      { path: "body.currentPassword", message: "Current password is incorrect" },
    ]);
  }

  const passwordHash = await hashPassword(input.newPassword);
  const currentFamily = auth.sessionId
    ? (await authRepository.findSessionFamily(auth.sessionId))?.familyId
    : undefined;
  await prisma.$transaction(async (tx) => {
    await authRepository.updatePassword(account.id, passwordHash, tx);
    await authRepository.revokeAllForUser(account.id, currentFamily, tx);
  });
  await mailer.send(passwordChangedEmail(account.email));
}
