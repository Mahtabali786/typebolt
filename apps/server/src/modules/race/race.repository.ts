import type { RaceSettings, RaceStanding } from "@typinglab/shared";

import { prisma } from "../../services/database.js";
import type { PlayerProfile } from "./race.room.js";

export interface StoredStanding extends RaceStanding {
  userId: string;
  attemptId: string | null;
}

/** Permanent race records. Live room state never touches the database. */
export const raceRepository = {
  async findProfile(userId: string): Promise<PlayerProfile | null> {
    const user = await prisma.user.findFirst({
      where: { id: userId, status: "ACTIVE" },
      select: {
        id: true,
        username: true,
        profile: { select: { displayName: true, avatarUrl: true } },
      },
    });
    return (
      user && {
        userId: user.id,
        username: user.username,
        displayName: user.profile?.displayName ?? user.username,
        avatarUrl: user.profile?.avatarUrl ?? null,
      }
    );
  },

  async createCompetition(input: {
    code: string;
    hostId: string;
    visibility: "PUBLIC" | "PRIVATE";
    settings: RaceSettings & { maxPlayers: number };
  }): Promise<string> {
    const competition = await prisma.competition.create({
      data: {
        type: input.visibility === "PUBLIC" ? "QUICK" : "PRIVATE",
        visibility: input.visibility === "PUBLIC" ? "PUBLIC" : "LINK",
        roomCode: input.code,
        hostId: input.hostId,
        languageCode: input.settings.language,
        settings: input.settings,
      },
      select: { id: true },
    });
    return competition.id;
  },

  updateSettings(id: string, settings: RaceSettings & { maxPlayers: number }) {
    return prisma.competition.update({ where: { id }, data: { settings } });
  },

  /** A random active prose passage in the language. */
  async randomPassage(languageCode: string, pick: (count: number) => number) {
    const where = { languageCode, kind: "PARAGRAPH" as const, isActive: true };
    const count = await prisma.typingPassage.count({ where });
    if (count === 0) return null;
    return prisma.typingPassage.findFirst({
      where,
      select: { id: true, content: true },
      orderBy: { id: "asc" },
      skip: pick(count),
    });
  },

  /** The players seated when the countdown began become the competition's participants. */
  async addParticipants(competitionId: string, userIds: string[], hostId: string) {
    await prisma.$transaction([
      prisma.competition.update({ where: { id: competitionId }, data: { hostId } }),
      prisma.competitionParticipant.createMany({
        data: userIds.map((userId) => ({ competitionId, userId })),
        skipDuplicates: true,
      }),
    ]);
  },

  /** A countdown that fell back to waiting: its participants are not final yet. */
  removeParticipants(competitionId: string) {
    return prisma.competitionParticipant.deleteMany({ where: { competitionId } });
  },

  markStarted(competitionId: string, startedAt: Date) {
    return prisma.competition.update({
      where: { id: competitionId },
      data: { status: "IN_PROGRESS", startedAt },
    });
  },

  markLeft(competitionId: string, userId: string, at: Date) {
    return prisma.competitionParticipant.updateMany({
      where: { competitionId, userId },
      data: { status: "LEFT", leftAt: at },
    });
  },

  /** Final standings, results and the competition's end, in one transaction. */
  async finish(competitionId: string, endedAt: Date, standings: StoredStanding[]) {
    await prisma.$transaction(async (tx) => {
      await tx.competition.update({
        where: { id: competitionId },
        data: { status: "COMPLETED", endedAt, roomCode: null },
      });
      for (const standing of standings) {
        const participant = await tx.competitionParticipant.update({
          where: { competitionId_userId: { competitionId, userId: standing.userId } },
          data: { status: standing.outcome, finalPlace: standing.place },
          select: { id: true },
        });
        await tx.competitionResult.create({
          data: {
            participantId: participant.id,
            round: 1,
            attemptId: standing.attemptId,
            status: standing.outcome === "FINISHED" ? "FINISHED" : "DNF",
            place: standing.place,
            finishedAt: standing.outcome === "FINISHED" ? endedAt : null,
          },
        });
      }
    });
  },

  cancel(competitionId: string, endedAt: Date) {
    return prisma.competition.updateMany({
      where: { id: competitionId, status: { in: ["LOBBY", "IN_PROGRESS"] } },
      data: { status: "CANCELLED", endedAt, roomCode: null },
    });
  },

  /**
   * Live rooms exist only in memory, so after a restart any room still open in the
   * database is gone: close those records.
   */
  cancelOrphaned(now: Date) {
    return prisma.competition.updateMany({
      where: { status: { in: ["LOBBY", "IN_PROGRESS"] }, type: { in: ["QUICK", "PRIVATE"] } },
      data: { status: "CANCELLED", endedAt: now, roomCode: null },
    });
  },
};
