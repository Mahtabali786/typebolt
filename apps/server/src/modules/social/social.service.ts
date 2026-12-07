import type {
  BlockedUser,
  CreateReportRequest,
  Friend,
  FriendRequest,
  Relationship,
  SocialUser,
} from "@typinglab/shared";

import { Prisma } from "../../generated/prisma/client.js";
import type { AuthContext } from "../../types/auth.js";
import { HttpError } from "../../utils/http-error.js";
import { socialRepository, type UserCard } from "./social.repository.js";

/**
 * Friends, blocks and reports (docs/RANKINGS.md §5).
 *
 * - A friend request to someone who already asked you accepts theirs.
 * - Requests respect the recipient's "allow friend requests" preference.
 * - A block replaces any friendship or request between the two and hides each from the
 *   other: profiles, requests, races and matchmaking. Only the blocker can lift it.
 * - Errors never reveal that someone blocked you: a blocked user is simply "not found".
 */

function card(user: UserCard): SocialUser {
  return {
    username: user.username,
    displayName: user.profile?.displayName ?? user.username,
    avatarUrl: user.profile?.avatarUrl ?? null,
  };
}

function other(row: { userLowId: string; userLow: UserCard; userHigh: UserCard }, me: string) {
  return row.userLowId === me ? row.userHigh : row.userLow;
}

/** The target user by username; 404 for unknown, inactive or self. */
async function target(auth: AuthContext, username: string) {
  const user = await socialRepository.findUser(username);
  if (user?.status !== "ACTIVE") throw HttpError.notFound("User");
  if (user.id === auth.userId) throw new HttpError("BAD_REQUEST", "That's you");
  return user;
}

export async function listFriends(auth: AuthContext): Promise<Friend[]> {
  const rows = await socialRepository.list(auth.userId, "ACCEPTED");
  return rows.map((row) => ({
    ...card(other(row, auth.userId)),
    since: (row.respondedAt ?? row.createdAt).toISOString(),
  }));
}

export async function listRequests(auth: AuthContext): Promise<FriendRequest[]> {
  const rows = await socialRepository.list(auth.userId, "PENDING");
  return rows.map((row) => ({
    ...card(other(row, auth.userId)),
    direction: row.requesterId === auth.userId ? ("outgoing" as const) : ("incoming" as const),
    sentAt: row.createdAt.toISOString(),
  }));
}

export async function listBlocked(auth: AuthContext): Promise<BlockedUser[]> {
  const rows = await socialRepository.list(auth.userId, "BLOCKED");
  return rows
    .filter((row) => row.requesterId === auth.userId)
    .map((row) => ({
      ...card(other(row, auth.userId)),
      blockedAt: (row.respondedAt ?? row.createdAt).toISOString(),
    }));
}

/** Sends a request, or accepts theirs if they already asked. Returns the new relationship. */
export async function sendFriendRequest(
  auth: AuthContext,
  username: string,
  now = new Date(),
): Promise<{ relationship: Relationship }> {
  const user = await target(auth, username);
  const existing = await socialRepository.findPair(auth.userId, user.id);
  if (existing?.status === "BLOCKED") throw HttpError.notFound("User");
  if (existing?.status === "ACCEPTED") return { relationship: "friends" };
  if (existing?.status === "PENDING") {
    if (existing.requesterId === auth.userId) return { relationship: "request_sent" };
    await socialRepository.accept(user.id, auth.userId, now);
    return { relationship: "friends" };
  }
  if (user.preferences?.allowFriendRequests === false) {
    throw new HttpError("FORBIDDEN", "This user isn't accepting friend requests");
  }
  try {
    await socialRepository.createRequest(auth.userId, user.id);
  } catch (error) {
    // Two requests crossing: the other one created the row first, so go again.
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") {
      throw error;
    }
    return sendFriendRequest(auth, username, now);
  }
  return { relationship: "request_sent" };
}

export async function acceptFriendRequest(
  auth: AuthContext,
  username: string,
  now = new Date(),
): Promise<void> {
  const user = await target(auth, username);
  if (!(await socialRepository.accept(user.id, auth.userId, now))) {
    throw HttpError.notFound("Friend request");
  }
}

/** Declines an incoming request or cancels an outgoing one. */
export async function removeFriendRequest(auth: AuthContext, username: string): Promise<void> {
  const user = await target(auth, username);
  if (!(await socialRepository.remove(auth.userId, user.id, "PENDING"))) {
    throw HttpError.notFound("Friend request");
  }
}

export async function removeFriend(auth: AuthContext, username: string): Promise<void> {
  const user = await target(auth, username);
  if (!(await socialRepository.remove(auth.userId, user.id, "ACCEPTED"))) {
    throw HttpError.notFound("Friend");
  }
}

export async function blockUser(auth: AuthContext, username: string, now = new Date()) {
  const user = await target(auth, username);
  const existing = await socialRepository.findPair(auth.userId, user.id);
  // Already blocked (by either side): nothing changes; their block can't be overwritten.
  if (existing?.status === "BLOCKED") return;
  await socialRepository.block(auth.userId, user.id, now);
}

export async function unblockUser(auth: AuthContext, username: string): Promise<void> {
  const user = await target(auth, username);
  if (!(await socialRepository.remove(auth.userId, user.id, "BLOCKED", auth.userId))) {
    throw HttpError.notFound("Block");
  }
}

/** The viewer's relationship to a user (for profiles). */
export async function relationshipBetween(viewerId: string, userId: string): Promise<Relationship> {
  if (viewerId === userId) return "self";
  const row = await socialRepository.findPair(viewerId, userId);
  if (!row) return "none";
  if (row.status === "ACCEPTED") return "friends";
  if (row.status === "BLOCKED") return "blocked";
  return row.requesterId === viewerId ? "request_sent" : "request_received";
}

export function isBlockedBetween(a: string, b: string): Promise<boolean> {
  return socialRepository.isBlocked(a, b);
}

/** Pairs of users (as "low:high" keys) where one has blocked the other. */
export async function blockedPairKeys(userIds: string[]): Promise<Set<string>> {
  if (userIds.length < 2) return new Set();
  const rows = await socialRepository.blockedPairs(userIds);
  return new Set(rows.map((row) => `${row.userLowId}:${row.userHighId}`));
}

/**
 * Reports a user, or one of their results or races, to the moderators. A reporter has at
 * most one open report per target; repeating it is accepted without creating another.
 */
export async function reportUser(
  auth: AuthContext,
  input: CreateReportRequest,
): Promise<{ reported: true }> {
  const user = await target(auth, input.username);
  let targetType: "USER" | "ATTEMPT" | "COMPETITION" = "USER";
  let targetId = user.id;
  if (input.attemptId) {
    const attempt = await socialRepository.attemptOwner(input.attemptId);
    if (attempt?.userId !== user.id) throw HttpError.notFound("Result");
    targetType = "ATTEMPT";
    targetId = input.attemptId;
  } else if (input.competitionId) {
    if (!(await socialRepository.isParticipant(input.competitionId, user.id))) {
      throw HttpError.notFound("Race");
    }
    targetType = "COMPETITION";
    targetId = input.competitionId;
  }
  if (await socialRepository.findOpenReport(auth.userId, targetType, targetId)) {
    return { reported: true };
  }
  const details = [`Reported user: ${user.username}`, input.details?.trim()]
    .filter(Boolean)
    .join("\n");
  await socialRepository.createReport({
    reporterId: auth.userId,
    targetType,
    targetId,
    reason: input.reason,
    details,
  });
  return { reported: true };
}
