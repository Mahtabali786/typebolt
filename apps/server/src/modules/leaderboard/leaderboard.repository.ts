import type { PaginationQuery } from "@typinglab/shared";

import type { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../services/database.js";
import { toSkipTake } from "../../utils/http/pagination.js";

export const leaderboardRepository = {
  findSeasonByNumber(number: number) {
    return prisma.season.findUnique({ where: { number } });
  },

  findSeasonActiveAt(instant: Date) {
    return prisma.season.findFirst({
      where: { startsAt: { lte: instant }, endsAt: { gt: instant } },
      orderBy: { startsAt: "desc" },
    });
  },

  /**
   * Season ratings, best first (served by the (season_id, rating DESC) index). Excludes
   * inactive accounts and users who opted out of leaderboards.
   */
  listRatings(seasonId: string, query: PaginationQuery) {
    const where: Prisma.CompetitionRatingWhereInput = {
      seasonId,
      user: {
        status: "ACTIVE",
        NOT: { preferences: { is: { showOnLeaderboards: false } } },
      },
    };
    return prisma.$transaction([
      prisma.competitionRating.findMany({
        where,
        orderBy: [{ rating: "desc" }, { id: "asc" }],
        include: {
          user: {
            select: {
              username: true,
              profile: { select: { displayName: true, countryCode: true } },
            },
          },
        },
        ...toSkipTake(query),
      }),
      prisma.competitionRating.count({ where }),
    ]);
  },
};
