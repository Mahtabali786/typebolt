import { prisma } from "../../services/database.js";

const ORDER = [{ sortOrder: "asc" as const }, { code: "asc" as const }];

export const achievementsRepository = {
  listVisible() {
    return prisma.achievement.findMany({ where: { isSecret: false }, orderBy: ORDER });
  },

  /** Every visible achievement plus the user's own secret ones once unlocked. */
  listForUser(userId: string) {
    return prisma.achievement.findMany({
      where: {
        OR: [{ isSecret: false }, { users: { some: { userId, unlockedAt: { not: null } } } }],
      },
      include: { users: { where: { userId }, select: { progress: true, unlockedAt: true } } },
      orderBy: ORDER,
    });
  },
};
