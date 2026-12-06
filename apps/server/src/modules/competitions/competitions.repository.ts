import type { CompetitionsQuery } from "@typinglab/shared";

import type { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../services/database.js";
import { definedOnly, inFilter } from "../../utils/http/filters.js";
import { toOrderBy, toSkipTake } from "../../utils/http/pagination.js";

const userRef = {
  select: { username: true, profile: { select: { displayName: true } } },
} satisfies Prisma.UserDefaultArgs;

const summaryInclude = {
  host: userRef,
  _count: { select: { participants: true } },
} satisfies Prisma.CompetitionInclude;

const detailInclude = {
  ...summaryInclude,
  participants: {
    orderBy: [{ finalPlace: { sort: "asc", nulls: "last" } }, { joinedAt: "asc" }],
    include: { user: userRef },
  },
} satisfies Prisma.CompetitionInclude;

export type CompetitionWithSummary = Prisma.CompetitionGetPayload<{
  include: typeof summaryInclude;
}>;
export type CompetitionWithDetail = Prisma.CompetitionGetPayload<{
  include: typeof detailInclude;
}>;

export const competitionsRepository = {
  /** Open public lobbies (served by the (status, visibility, created_at) index). */
  listPublicLobbies(query: CompetitionsQuery) {
    const where: Prisma.CompetitionWhereInput = {
      status: "LOBBY",
      visibility: "PUBLIC",
      ...definedOnly({ type: inFilter(query.type) }),
    };
    return prisma.$transaction([
      prisma.competition.findMany({
        where,
        include: summaryInclude,
        orderBy: toOrderBy<
          CompetitionsQuery["sort"]["field"],
          Prisma.CompetitionOrderByWithRelationInput
        >(query.sort, { createdAt: (direction) => ({ createdAt: direction }) }, (direction) => ({
          id: direction,
        })),
        ...toSkipTake(query),
      }),
      prisma.competition.count({ where }),
    ]);
  },

  findById(id: string) {
    return prisma.competition.findUnique({ where: { id }, include: detailInclude });
  },
};
