import type { PaginationQuery } from "@typinglab/shared";

import { prisma } from "../../services/database.js";
import { toSkipTake } from "../../utils/http/pagination.js";

export const matchmakingRepository = {
  /** A user's queue history, newest first (served by the (user_id, queued_at) index). */
  listHistory(userId: string, query: PaginationQuery) {
    const where = { userId };
    return prisma.$transaction([
      prisma.matchmakingRecord.findMany({
        where,
        orderBy: [{ queuedAt: "desc" }, { id: "desc" }],
        ...toSkipTake(query),
      }),
      prisma.matchmakingRecord.count({ where }),
    ]);
  },
};
