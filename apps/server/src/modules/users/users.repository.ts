import { prisma } from "../../services/database.js";

export const usersRepository = {
  findIdentity(id: string) {
    return prisma.user.findUnique({
      where: { id },
      select: { id: true, role: true, status: true },
    });
  },

  findWithProfile(id: string) {
    return prisma.user.findUnique({ where: { id }, include: { profile: true } });
  },

  findByUsernameWithProfile(username: string) {
    return prisma.user.findUnique({ where: { username }, include: { profile: true } });
  },

  async areFriends(userA: string, userB: string): Promise<boolean> {
    const [low, high] = userA < userB ? [userA, userB] : [userB, userA];
    const friendship = await prisma.friendship.findUnique({
      where: { userLowId_userHighId: { userLowId: low, userHighId: high } },
      select: { status: true },
    });
    return friendship?.status === "ACCEPTED";
  },
};
