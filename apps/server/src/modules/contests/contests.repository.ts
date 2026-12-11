import type { ContestsQuery } from "@typinglab/shared";

import type { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../services/database.js";
import { toSkipTake } from "../../utils/http/pagination.js";

export const playerSelect = {
  select: { username: true, profile: { select: { displayName: true, avatarUrl: true } } },
} satisfies Prisma.UserDefaultArgs;

export type PlayerRow = Prisma.UserGetPayload<typeof playerSelect>;

const contestInclude = { host: playerSelect } satisfies Prisma.ContestInclude;
export type ContestRow = Prisma.ContestGetPayload<{ include: typeof contestInclude }>;

const entryInclude = { user: playerSelect } satisfies Prisma.ContestEntryInclude;
export type EntryRow = Prisma.ContestEntryGetPayload<{ include: typeof entryInclude }>;

/** Fastest first; an earlier best breaks ties (the index on contest_entries). */
const STANDING_ORDER = [
  { wpm: "desc" },
  { bestAt: "asc" },
] satisfies Prisma.ContestEntryOrderByWithRelationInput[];

export const contestsRepository = {
  /** Running public competitions (served by the (visibility, ends_at) index). */
  async listRunning(query: ContestsQuery, now: Date) {
    const where: Prisma.ContestWhereInput = {
      visibility: "PUBLIC",
      endsAt: { gt: now },
      ...(query.language && { languageCode: query.language }),
    };
    const { skip, take } = toSkipTake(query);
    const [rows, total] = await prisma.$transaction([
      prisma.contest.findMany({
        where,
        include: contestInclude,
        orderBy: [{ [query.sort.field]: query.sort.direction }, { createdAt: "desc" }],
        skip,
        take,
      }),
      prisma.contest.count({ where }),
    ]);
    return { rows, total };
  },

  /** The leader of each competition (one row per competition). */
  leaders(contestIds: string[]) {
    if (contestIds.length === 0) return Promise.resolve([] as EntryRow[]);
    return prisma.contestEntry.findMany({
      where: { contestId: { in: contestIds } },
      include: entryInclude,
      orderBy: [{ contestId: "asc" }, ...STANDING_ORDER],
      distinct: ["contestId"],
    });
  },

  findByCode(code: string) {
    return prisma.contest.findUnique({ where: { code }, include: contestInclude });
  },

  standings(contestId: string, take: number) {
    return prisma.contestEntry.findMany({
      where: { contestId },
      include: entryInclude,
      orderBy: STANDING_ORDER,
      take,
    });
  },

  findEntry(contestId: string, userId: string) {
    return prisma.contestEntry.findUnique({
      where: { contestId_userId: { contestId, userId } },
      include: entryInclude,
    });
  },

  /** How many players are ahead of a result (for a rank outside the listed rows). */
  countAhead(contestId: string, wpm: number, bestAt: Date) {
    return prisma.contestEntry.count({
      where: { contestId, OR: [{ wpm: { gt: wpm } }, { wpm, bestAt: { lt: bestAt } }] },
    });
  },

  async isGuest(userId: string): Promise<boolean> {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { isGuest: true } });
    return user?.isGuest ?? false;
  },

  countCreatedBy(hostId: string, since: Date) {
    return prisma.contest.count({ where: { hostId, createdAt: { gte: since } } });
  },

  /** Creates the competition with this code unless it exists (two first visitors at once). */
  createOnce(data: Prisma.ContestUncheckedCreateInput & { code: string }) {
    return prisma.contest.upsert({
      where: { code: data.code },
      create: data,
      update: {},
      include: contestInclude,
    });
  },

  create(data: Prisma.ContestUncheckedCreateInput) {
    return prisma.contest.create({ data, include: contestInclude });
  },

  /** Competitions created since, and the verified competition results submitted since. */
  async statsSince(since: Date) {
    const finishedWhere: Prisma.ContestAttemptWhereInput = {
      attempt: { status: "COMPLETED", integrityStatus: "VERIFIED", completedAt: { gte: since } },
    };
    const [created, finished, players] = await prisma.$transaction([
      prisma.contest.findMany({
        where: { createdAt: { gte: since } },
        select: { code: true, visibility: true, participants: true },
      }),
      prisma.contestAttempt.count({ where: finishedWhere }),
      prisma.contestAttempt.findMany({
        where: finishedWhere,
        select: { userId: true },
        distinct: ["userId"],
      }),
    ]);
    return { created, finished, participants: players.length };
  },
};
