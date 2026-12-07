import {
  hasPermission,
  type AdminUser,
  type AdminUserDetail,
  type AdminUserQuery,
  type ChangeRoleRequest,
  type SuspendUserRequest,
  type UserRole,
} from "@typinglab/shared";

import type { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../services/database.js";
import type { AuthContext } from "../../types/auth.js";
import { HttpError } from "../../utils/http-error.js";
import { toOrderBy, toPage, toSkipTake } from "../../utils/http/pagination.js";
import type { Page } from "../../utils/http/response.js";
import { authRepository } from "../auth/auth.repository.js";
import { audit } from "./admin.audit.js";
import { toAuditEntry } from "./admin.service.js";

/**
 * User management (docs/ADMIN.md §4.1). Staff see an account's public identity, role,
 * status and activity counts; never its email address, sessions, IP addresses or private
 * settings. Every change is audited with its reason, in the same transaction.
 *
 * Safeguards: nobody can act on their own account; changing a staff account (or anyone's
 * role) needs `users.roles`; destructive actions need the username typed again; the last
 * active admin can't be demoted or suspended.
 */

const userSelect = {
  id: true,
  username: true,
  role: true,
  status: true,
  emailVerifiedAt: true,
  createdAt: true,
  lastActiveAt: true,
  profile: { select: { displayName: true, avatarUrl: true, visibility: true } },
} satisfies Prisma.UserSelect;

type UserRow = Prisma.UserGetPayload<{ select: typeof userSelect }>;

function toAdminUser(row: UserRow): AdminUser {
  return {
    id: row.id,
    username: row.username,
    displayName: row.profile?.displayName ?? row.username,
    avatarUrl: row.profile?.avatarUrl ?? null,
    role: row.role,
    status: row.status,
    emailVerified: row.emailVerifiedAt !== null,
    createdAt: row.createdAt.toISOString(),
    lastActiveAt: row.lastActiveAt?.toISOString() ?? null,
  };
}

export async function listUsers(query: AdminUserQuery): Promise<Page<AdminUser>> {
  const where: Prisma.UserWhereInput = {
    ...(query.role && { role: query.role }),
    ...(query.status && { status: query.status }),
    ...(query.q && {
      OR: [
        { username: { contains: query.q.toLowerCase() } },
        { profile: { displayName: { contains: query.q, mode: "insensitive" } } },
      ],
    }),
  };
  const [rows, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: userSelect,
      orderBy: toOrderBy<AdminUserQuery["sort"]["field"], Prisma.UserOrderByWithRelationInput>(
        query.sort,
        {
          createdAt: (direction) => ({ createdAt: direction }),
          username: (direction) => ({ username: direction }),
          lastActiveAt: (direction) => ({ lastActiveAt: { sort: direction, nulls: "last" } }),
        },
        (direction) => ({ id: direction }),
      ),
      ...toSkipTake(query),
    }),
    prisma.user.count({ where }),
  ]);
  return toPage(rows.map(toAdminUser), total, query);
}

async function findUser(id: string): Promise<UserRow> {
  const row = await prisma.user.findUnique({ where: { id }, select: userSelect });
  if (!row) throw HttpError.notFound("User");
  return row;
}

export async function getUser(id: string): Promise<AdminUserDetail> {
  const row = await findUser(id);
  const [tests, flagged, races, reports, openReports, history] = await Promise.all([
    prisma.typingAttempt.count({ where: { userId: id, status: "COMPLETED", context: "TEST" } }),
    prisma.typingAttempt.count({ where: { userId: id, integrityStatus: "FLAGGED" } }),
    prisma.competitionParticipant.count({
      where: { userId: id, competition: { status: "COMPLETED" } },
    }),
    reportsAgainst(id),
    reportsAgainst(id, true),
    prisma.adminAuditLog.findMany({
      where: { targetType: "user", targetId: id },
      include: { actor: { select: { id: true, username: true } } },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);
  return {
    ...toAdminUser(row),
    visibility: row.profile?.visibility ?? "PUBLIC",
    stats: {
      testsCompleted: tests,
      flaggedTests: flagged,
      races,
      reportsAgainst: reports,
      openReportsAgainst: openReports,
    },
    history: history.map(toAuditEntry),
  };
}

/** Reports about the user, or about their results or races. */
function reportsAgainst(userId: string, openOnly = false): Promise<number> {
  return prisma.reportedContent.count({
    where: {
      subjectUserId: userId,
      ...(openOnly && { status: { in: ["OPEN", "REVIEWING"] } }),
    },
  });
}

/** Common checks before changing someone else's account. */
async function target(actor: AuthContext, id: string, confirmUsername?: string) {
  if (actor.userId === id) throw new HttpError("BAD_REQUEST", "You can't change your own account");
  const row = await findUser(id);
  if (row.status === "DELETED") throw new HttpError("CONFLICT", "This account was deleted");
  // Only those who manage roles may act on staff accounts.
  if (row.role !== "USER" && !hasPermission(actor.role, "users.roles")) {
    throw new HttpError("FORBIDDEN", "Only administrators can change staff accounts");
  }
  if (confirmUsername !== undefined && confirmUsername.toLowerCase() !== row.username) {
    throw new HttpError("VALIDATION_FAILED", "Type the username to confirm", [
      { path: "body.confirmUsername", message: "Doesn't match the username" },
    ]);
  }
  return row;
}

/** The last active admin can never lose admin rights. */
async function assertNotLastAdmin(tx: Prisma.TransactionClient, row: UserRow) {
  if (row.role !== "ADMIN") return;
  const admins = await tx.user.count({ where: { role: "ADMIN", status: "ACTIVE" } });
  if (admins <= 1) throw new HttpError("CONFLICT", "This is the last active administrator");
}

/** Suspends the account and signs it out everywhere. */
export async function suspendUser(
  actor: AuthContext,
  id: string,
  input: SuspendUserRequest,
): Promise<AdminUser> {
  const row = await target(actor, id, input.confirmUsername);
  if (row.status !== "ACTIVE") throw new HttpError("CONFLICT", "This account isn't active");
  await prisma.$transaction(async (tx) => {
    await assertNotLastAdmin(tx, row);
    await tx.user.update({ where: { id }, data: { status: "SUSPENDED" } });
    await authRepository.revokeAllForUser(id, undefined, tx);
    await audit(tx, {
      actorId: actor.userId,
      action: "user.suspend",
      targetType: "user",
      targetId: id,
      metadata: { username: row.username, reason: input.reason },
    });
  });
  return toAdminUser(await findUser(id));
}

export async function reactivateUser(
  actor: AuthContext,
  id: string,
  input: { reason: string },
): Promise<AdminUser> {
  const row = await target(actor, id);
  if (row.status !== "SUSPENDED") throw new HttpError("CONFLICT", "This account isn't suspended");
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id }, data: { status: "ACTIVE" } });
    await audit(tx, {
      actorId: actor.userId,
      action: "user.reactivate",
      targetType: "user",
      targetId: id,
      metadata: { username: row.username, reason: input.reason },
    });
  });
  return toAdminUser(await findUser(id));
}

export async function changeRole(
  actor: AuthContext,
  id: string,
  input: ChangeRoleRequest,
): Promise<AdminUser> {
  const row = await target(actor, id, input.confirmUsername);
  if (row.role === input.role) return toAdminUser(row);
  const from: UserRole = row.role;
  await prisma.$transaction(async (tx) => {
    await assertNotLastAdmin(tx, row);
    await tx.user.update({ where: { id }, data: { role: input.role } });
    await audit(tx, {
      actorId: actor.userId,
      action: "user.role.change",
      targetType: "user",
      targetId: id,
      metadata: { username: row.username, from, to: input.role, reason: input.reason },
    });
  });
  return toAdminUser(await findUser(id));
}
