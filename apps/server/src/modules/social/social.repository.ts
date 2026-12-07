import type { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../services/database.js";

/**
 * Friendships and blocks share one row per pair of users, keyed by the pair in canonical
 * order (low id, high id), so two people can never hold two conflicting relationships.
 * `requesterId` is who sent the request or placed the block.
 */
export function pairKey(a: string, b: string) {
  const [userLowId, userHighId] = a < b ? [a, b] : [b, a];
  return { userLowId, userHighId };
}

const userCard = {
  id: true,
  username: true,
  profile: { select: { displayName: true, avatarUrl: true } },
} satisfies Prisma.UserSelect;

export type UserCard = Prisma.UserGetPayload<{ select: typeof userCard }>;

const withUsers = {
  userLow: { select: userCard },
  userHigh: { select: userCard },
} satisfies Prisma.FriendshipInclude;

/** Rows where the user is either side of the pair. */
function involving(userId: string, status: "PENDING" | "ACCEPTED" | "BLOCKED") {
  return { status, OR: [{ userLowId: userId }, { userHighId: userId }] };
}

/** Ids of the user's accepted friends. */
export async function friendIds(userId: string): Promise<string[]> {
  const rows = await prisma.friendship.findMany({
    where: involving(userId, "ACCEPTED"),
    select: { userLowId: true, userHighId: true },
  });
  return rows.map((row) => (row.userLowId === userId ? row.userHighId : row.userLowId));
}

export const socialRepository = {
  findUser(username: string) {
    return prisma.user.findUnique({
      where: { username },
      select: {
        ...userCard,
        status: true,
        preferences: { select: { allowFriendRequests: true } },
      },
    });
  },

  findPair(a: string, b: string) {
    return prisma.friendship.findUnique({ where: { userLowId_userHighId: pairKey(a, b) } });
  },

  list(userId: string, status: "PENDING" | "ACCEPTED" | "BLOCKED") {
    return prisma.friendship.findMany({
      where: involving(userId, status),
      include: withUsers,
      orderBy: [{ respondedAt: "desc" }, { createdAt: "desc" }],
      take: 500,
    });
  },

  createRequest(from: string, to: string) {
    return prisma.friendship.create({
      data: { ...pairKey(from, to), requesterId: from, status: "PENDING" },
    });
  },

  /** Accepts a pending request sent to `recipient`; false if there was none. */
  async accept(requester: string, recipient: string, now: Date): Promise<boolean> {
    const { count } = await prisma.friendship.updateMany({
      where: { ...pairKey(requester, recipient), requesterId: requester, status: "PENDING" },
      data: { status: "ACCEPTED", respondedAt: now },
    });
    return count === 1;
  },

  /** Deletes the pair's row if it has the given status; false if it didn't. */
  async remove(
    a: string,
    b: string,
    status: "PENDING" | "ACCEPTED" | "BLOCKED",
    requesterId?: string,
  ): Promise<boolean> {
    const { count } = await prisma.friendship.deleteMany({
      where: { ...pairKey(a, b), status, ...(requesterId ? { requesterId } : {}) },
    });
    return count === 1;
  },

  /** Replaces whatever the pair had (request, friendship) with a block by `blocker`. */
  block(blocker: string, blocked: string, now: Date) {
    const key = pairKey(blocker, blocked);
    return prisma.friendship.upsert({
      where: { userLowId_userHighId: key },
      create: { ...key, requesterId: blocker, status: "BLOCKED", respondedAt: now },
      update: { requesterId: blocker, status: "BLOCKED", respondedAt: now },
    });
  },

  /** Whether either user has blocked the other. */
  async isBlocked(a: string, b: string): Promise<boolean> {
    const row = await prisma.friendship.findUnique({
      where: { userLowId_userHighId: pairKey(a, b) },
      select: { status: true },
    });
    return row?.status === "BLOCKED";
  },

  /** Pairs among `userIds` where one has blocked the other. */
  blockedPairs(userIds: string[]) {
    return prisma.friendship.findMany({
      where: { status: "BLOCKED", userLowId: { in: userIds }, userHighId: { in: userIds } },
      select: { userLowId: true, userHighId: true },
    });
  },

  findOpenReport(
    reporterId: string,
    targetType: "USER" | "ATTEMPT" | "COMPETITION",
    targetId: string,
    subjectUserId: string,
  ) {
    return prisma.reportedContent.findFirst({
      where: {
        reporterId,
        targetType,
        targetId,
        subjectUserId,
        status: { in: ["OPEN", "REVIEWING"] },
      },
      select: { id: true },
    });
  },

  createReport(data: Prisma.ReportedContentUncheckedCreateInput) {
    return prisma.reportedContent.create({ data, select: { id: true } });
  },

  attemptOwner(attemptId: string) {
    return prisma.typingAttempt.findUnique({ where: { id: attemptId }, select: { userId: true } });
  },

  isParticipant(competitionId: string, userId: string) {
    return prisma.competitionParticipant.findFirst({
      where: { competitionId, userId },
      select: { id: true },
    });
  },
};
