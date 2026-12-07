import type { ChallengePeriod } from "../../generated/prisma/client.js";
import { prisma } from "../../services/database.js";

const challengeSelect = {
  id: true,
  period: true,
  startsOn: true,
  title: true,
  description: true,
  languageCode: true,
  passageId: true,
  testConfig: true,
  criteria: true,
  xpReward: true,
} as const;

export const challengesRepository = {
  /** The challenges starting on the given dates, one per period at most. */
  findStartingOn(starts: { period: ChallengePeriod; startsOn: Date }[]) {
    return prisma.dailyChallenge.findMany({ where: { OR: starts }, select: challengeSelect });
  },

  findById(id: string) {
    return prisma.dailyChallenge.findUnique({ where: { id }, select: challengeSelect });
  },

  /** Submitted attempts (verdict set) of one player on some challenges. */
  findVerdicts(userId: string, challengeIds: string[]) {
    return prisma.challengeAttempt.findMany({
      where: { userId, challengeId: { in: challengeIds }, passed: { not: null } },
      select: { challengeId: true, passed: true },
    });
  },
};

export type ChallengeRow = NonNullable<Awaited<ReturnType<typeof challengesRepository.findById>>>;
