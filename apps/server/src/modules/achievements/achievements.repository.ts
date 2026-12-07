import { prisma } from "../../services/database.js";

const ORDER = [{ sortOrder: "asc" as const }, { code: "asc" as const }];

export const achievementsRepository = {
  listVisible() {
    return prisma.achievement.findMany({
      where: { isSecret: false, isActive: true },
      orderBy: ORDER,
    });
  },

  /** Every visible, active achievement plus any (secret or retired) the user unlocked. */
  listForUser(userId: string) {
    return prisma.achievement.findMany({
      where: {
        OR: [
          { isSecret: false, isActive: true },
          { users: { some: { userId, unlockedAt: { not: null } } } },
        ],
      },
      include: { users: { where: { userId }, select: { progress: true, unlockedAt: true } } },
      orderBy: ORDER,
    });
  },
};
