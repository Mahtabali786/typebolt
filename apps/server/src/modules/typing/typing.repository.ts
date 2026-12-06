import type { AttemptsQuery } from "@typinglab/shared";

import type { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../services/database.js";
import { dateRangeFilter, definedOnly, inFilter } from "../../utils/http/filters.js";
import { toOrderBy, toSkipTake } from "../../utils/http/pagination.js";

const attemptSummaryInclude = {
  test: {
    select: { mode: true, languageCode: true, durationSeconds: true, wordCount: true },
  },
  result: { select: { wpm: true, rawWpm: true, accuracy: true, consistency: true } },
} satisfies Prisma.TypingAttemptInclude;

export type AttemptWithSummary = Prisma.TypingAttemptGetPayload<{
  include: typeof attemptSummaryInclude;
}>;

export const typingRepository = {
  /** One page of a user's attempts plus the total, in a single round trip. */
  async listAttempts(
    userId: string,
    query: AttemptsQuery,
  ): Promise<[AttemptWithSummary[], number]> {
    const where: Prisma.TypingAttemptWhereInput = {
      userId,
      ...definedOnly({
        status: inFilter(query.status),
        context: inFilter(query.context),
        startedAt: dateRangeFilter(query),
      }),
      ...(query.mode && { test: { mode: { in: query.mode } } }),
    };

    return prisma.$transaction([
      prisma.typingAttempt.findMany({
        where,
        include: attemptSummaryInclude,
        orderBy: toOrderBy<
          AttemptsQuery["sort"]["field"],
          Prisma.TypingAttemptOrderByWithRelationInput
        >(
          query.sort,
          {
            startedAt: (direction) => ({ startedAt: direction }),
            wpm: (direction) => ({ result: { wpm: direction } }),
            accuracy: (direction) => ({ result: { accuracy: direction } }),
          },
          (direction) => ({ id: direction }),
        ),
        ...toSkipTake(query),
      }),
      prisma.typingAttempt.count({ where }),
    ]);
  },
};
