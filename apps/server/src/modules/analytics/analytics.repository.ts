import { prisma } from "../../services/database.js";

export const analyticsRepository = {
  /** Aggregates over a user's completed attempts since `since` (all time when undefined). */
  summarise(userId: string, since: Date | undefined) {
    return prisma.typingResult.aggregate({
      where: {
        attempt: {
          userId,
          status: "COMPLETED",
          ...(since && { completedAt: { gte: since } }),
        },
      },
      _count: { _all: true },
      _avg: { wpm: true, accuracy: true },
      _max: { wpm: true },
      _sum: { durationMs: true },
    });
  },
};
