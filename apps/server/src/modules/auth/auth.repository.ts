import type { AuthProvider, Prisma, VerificationPurpose } from "../../generated/prisma/client.js";
import { prisma } from "../../services/database.js";

/** Accepts the root client or a transaction client, so services can compose atomic flows. */
type Db = Prisma.TransactionClient;

/** Everything needed to authenticate a user and describe their session. */
const accountSelect = {
  id: true,
  email: true,
  username: true,
  role: true,
  status: true,
  isGuest: true,
  passwordHash: true,
  emailVerifiedAt: true,
  createdAt: true,
  profile: { select: { displayName: true, avatarUrl: true } },
} satisfies Prisma.UserSelect;

export type AccountRow = Prisma.UserGetPayload<{ select: typeof accountSelect }>;

export interface NewSession {
  userId: string;
  tokenHash: string;
  familyId: string;
  expiresAt: Date;
  userAgent: string | null;
  ipAddress: string | null;
}

export const authRepository = {
  // --- Accounts ------------------------------------------------------------------------

  findAccountById(id: string, db: Db = prisma) {
    return db.user.findUnique({ where: { id }, select: accountSelect });
  },

  findAccountByEmail(email: string, db: Db = prisma) {
    return db.user.findUnique({ where: { email }, select: accountSelect });
  },

  findAccountByUsername(username: string, db: Db = prisma) {
    return db.user.findUnique({ where: { username }, select: accountSelect });
  },

  /** Which of the two unique identities is already taken (for a precise 409). */
  async findTakenIdentity(
    email: string,
    username: string,
    db: Db = prisma,
  ): Promise<"email" | "username" | null> {
    const existing = await db.user.findFirst({
      where: { OR: [{ email }, { username }] },
      select: { email: true },
    });
    if (!existing) return null;
    return existing.email === email ? "email" : "username";
  },

  isUsernameTaken(username: string, db: Db = prisma): Promise<boolean> {
    return db.user.count({ where: { username } }).then((count) => count > 0);
  },

  /** Creates the account with its profile, settings and preferences rows in one statement. */
  createAccount(data: { email: string; username: string; passwordHash: string }, db: Db = prisma) {
    return db.user.create({
      data: {
        ...data,
        profile: { create: { displayName: data.username } },
        settings: { create: {} },
        preferences: { create: {} },
      },
      select: accountSelect,
    });
  },

  // --- Guests ----------------------------------------------------------------------------

  /** A guest racer: generated name, no password, a placeholder address that never receives mail. */
  createGuestAccount(
    data: { email: string; username: string; displayName: string },
    db: Db = prisma,
  ) {
    return db.user.create({
      data: {
        email: data.email,
        username: data.username,
        passwordHash: null,
        isGuest: true,
        profile: { create: { displayName: data.displayName } },
        settings: { create: {} },
        preferences: { create: {} },
      },
      select: accountSelect,
    });
  },

  /** Turns a guest into a full account (registering while signed in as that guest). */
  claimGuestAccount(
    userId: string,
    data: { email: string; username: string; passwordHash: string },
    db: Db = prisma,
  ) {
    return db.user.update({
      where: { id: userId },
      data: {
        ...data,
        isGuest: false,
        profile: { update: { displayName: data.username } },
      },
      select: accountSelect,
    });
  },

  // --- Sign-in providers (OAuth) ---------------------------------------------------------

  /** The account a provider identity is linked to, if any. */
  findAccountByProvider(provider: AuthProvider, providerAccountId: string, db: Db = prisma) {
    return db.authAccount
      .findUnique({
        where: { provider_providerAccountId: { provider, providerAccountId } },
        select: { user: { select: accountSelect } },
      })
      .then((link) => link?.user ?? null);
  },

  linkProvider(
    data: {
      userId: string;
      provider: AuthProvider;
      providerAccountId: string;
      providerEmail: string | null;
    },
    db: Db = prisma,
  ) {
    return db.authAccount.create({ data });
  },

  /** An account created through a provider: no password, the provider identity linked. */
  createOAuthAccount(
    data: {
      email: string;
      username: string;
      displayName: string;
      emailVerified: boolean;
      provider: AuthProvider;
      providerAccountId: string;
    },
    db: Db = prisma,
  ) {
    return db.user.create({
      data: {
        email: data.email,
        username: data.username,
        passwordHash: null,
        emailVerifiedAt: data.emailVerified ? new Date() : null,
        profile: { create: { displayName: data.displayName } },
        settings: { create: {} },
        preferences: { create: {} },
        authAccounts: {
          create: {
            provider: data.provider,
            providerAccountId: data.providerAccountId,
            providerEmail: data.email,
          },
        },
      },
      select: accountSelect,
    });
  },

  updatePassword(userId: string, passwordHash: string, db: Db = prisma) {
    return db.user.update({ where: { id: userId }, data: { passwordHash } });
  },

  markEmailVerified(userId: string, db: Db = prisma) {
    return db.user.updateMany({
      where: { id: userId, emailVerifiedAt: null },
      data: { emailVerifiedAt: new Date() },
    });
  },

  touchLastActive(userId: string, db: Db = prisma) {
    return db.user.update({ where: { id: userId }, data: { lastActiveAt: new Date() } });
  },

  // --- Refresh-token sessions -----------------------------------------------------------

  createSession(data: NewSession, db: Db = prisma) {
    return db.authSession.create({ data, select: { id: true } });
  },

  findSessionByTokenHash(tokenHash: string, db: Db = prisma) {
    return db.authSession.findUnique({
      where: { tokenHash },
      include: { user: { select: accountSelect } },
    });
  },

  /** Marks `oldId` as rotated into `newId`. */
  markRotated(oldId: string, newId: string, db: Db = prisma) {
    return db.authSession.update({
      where: { id: oldId },
      data: { revokedAt: new Date(), replacedById: newId, lastUsedAt: new Date() },
    });
  },

  revokeFamily(familyId: string, db: Db = prisma) {
    return db.authSession.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },

  /**
   * Revokes every active session of a user, optionally keeping one device. A device is a
   * rotation family (its current session id changes on every refresh), so keep by family.
   */
  revokeAllForUser(userId: string, exceptFamilyId?: string, db: Db = prisma) {
    return db.authSession.updateMany({
      where: {
        userId,
        revokedAt: null,
        ...(exceptFamilyId && { NOT: { familyId: exceptFamilyId } }),
      },
      data: { revokedAt: new Date() },
    });
  },

  findSessionFamily(sessionId: string, db: Db = prisma) {
    return db.authSession.findUnique({ where: { id: sessionId }, select: { familyId: true } });
  },

  // --- Email-link tokens ----------------------------------------------------------------

  createEmailToken(
    data: { userId: string; purpose: VerificationPurpose; tokenHash: string; expiresAt: Date },
    db: Db = prisma,
  ) {
    return db.verificationToken.create({ data });
  },

  findEmailToken(tokenHash: string, purpose: VerificationPurpose, db: Db = prisma) {
    return db.verificationToken
      .findUnique({
        where: { tokenHash },
        include: { user: { select: { id: true, email: true, status: true } } },
      })
      .then((token) => (token?.purpose === purpose ? token : null));
  },

  /** Consumes a token only if it is still unused — the single-use guarantee under concurrency. */
  async consumeEmailToken(id: string, db: Db = prisma): Promise<boolean> {
    const { count } = await db.verificationToken.updateMany({
      where: { id, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    return count === 1;
  },

  /** Invalidates outstanding tokens of a purpose (a new link supersedes older ones). */
  deleteUnusedEmailTokens(userId: string, purpose: VerificationPurpose, db: Db = prisma) {
    return db.verificationToken.deleteMany({ where: { userId, purpose, consumedAt: null } });
  },
};
