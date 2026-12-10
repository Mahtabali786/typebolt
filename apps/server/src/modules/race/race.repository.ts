import {
  raceEffectOf,
  typingDisplaySchema,
  type RaceSettings,
  type RaceStanding,
} from "@typinglab/shared";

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
        isGuest: true,
        profile: { select: { displayName: true, avatarUrl: true } },
        settings: { select: { display: true } },
      },
    });
    // The stored display document is repaired field by field: never a broken race.
    const display = user && typingDisplaySchema.parse(user.settings?.display ?? null);
    return (
      user &&
      display && {
        userId: user.id,
        username: user.username,
        displayName: user.profile?.displayName ?? user.username,
        avatarUrl: user.profile?.avatarUrl ?? null,
        character: display.raceCharacter,
        effect: raceEffectOf(display),
        guest: user.isGuest,
      }
    );
  },

  /** Names and faces of the players online (the lobby's "who's online" list). */
  findPeople(userIds: string[]) {
    if (userIds.length === 0) return Promise.resolve([]);
    return prisma.user.findMany({
      where: { id: { in: userIds }, status: "ACTIVE" },
      select: {
        id: true,
        username: true,
        isGuest: true,
        profile: { select: { displayName: true, avatarUrl: true } },
      },
    });
  },

  async createCompetition(input: {
    code: string;
    hostId: string;
    visibility: "PUBLIC" | "PRIVATE" | "MATCH";
    settings: RaceSettings & { maxPlayers: number };
    /** Matched races are RANKED and need the season they count towards. */
    seasonId?: string | null;
  }): Promise<string> {
    const ranked = input.visibility === "MATCH" && Boolean(input.seasonId);
    const competition = await prisma.competition.create({
      data: {
        type: ranked ? "RANKED" : input.visibility === "PRIVATE" ? "PRIVATE" : "QUICK",
        seasonId: ranked ? (input.seasonId ?? null) : null,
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
  /** Completed races each user has finished (verified or not), keyed by user id. */
  async finishedRaceCounts(userIds: string[]): Promise<Map<string, number>> {
    if (userIds.length === 0) return new Map();
    const rows = await prisma.competitionParticipant.groupBy({
      by: ["userId"],
      where: {
        userId: { in: userIds },
        status: "FINISHED",
        competition: { status: "COMPLETED" },
      },
      _count: { _all: true },
    });
    return new Map(rows.map((row) => [row.userId, row._count._all]));
  },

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

  /**
   * Final standings, results and the competition's end, in one transaction. Exactly once:
   * only a competition still IN_PROGRESS is completed, so a repeated call (or one from a
   * process whose race was already closed by a restart) writes nothing. Returns whether
   * this call stored the results.
   */
  async finish(competitionId: string, endedAt: Date, standings: StoredStanding[]) {
    return prisma.$transaction(async (tx) => {
      const claimed = await tx.competition.updateMany({
        where: { id: competitionId, status: "IN_PROGRESS" },
        data: { status: "COMPLETED", endedAt, roomCode: null },
      });
      if (claimed.count === 0) return false;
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
      return true;
    });
  },

  /**
   * Closes an open competition. `ended_at` is never set before `started_at` (a CHECK
   * constraint), even if the clock moved backwards, e.g. across a restart.
   */
  cancel(competitionId: string, endedAt: Date) {
    return prisma.$executeRaw`
      UPDATE competitions
      SET status = 'CANCELLED', room_code = NULL,
          ended_at = GREATEST(${endedAt}::timestamptz, COALESCE(started_at, ${endedAt}::timestamptz))
      WHERE id = ${competitionId}::uuid AND status IN ('LOBBY', 'IN_PROGRESS')`;
  },

  /**
   * Live rooms exist only in memory, so after a restart any room still open in the
   * database is gone: close those records.
   */
  cancelOrphaned(now: Date) {
    return prisma.$executeRaw`
      UPDATE competitions
      SET status = 'CANCELLED', room_code = NULL,
          ended_at = GREATEST(${now}::timestamptz, COALESCE(started_at, ${now}::timestamptz))
      WHERE status IN ('LOBBY', 'IN_PROGRESS') AND type IN ('QUICK', 'PRIVATE', 'RANKED')`;
  },

  /** Recent average net wpm over the user's last verified tests; null with too little history. */
  async recentSkill(userId: string, sample = 20, minimum = 3): Promise<number | null> {
    const rows = await prisma.typingResult.findMany({
      where: {
        attempt: { userId, status: "COMPLETED", integrityStatus: "VERIFIED" },
      },
      orderBy: { attempt: { completedAt: "desc" } },
      take: sample,
      select: { wpm: true },
    });
    if (rows.length < minimum) return null;
    return rows.reduce((sum, row) => sum + row.wpm, 0) / rows.length;
  },

  recordMatchmaking(input: {
    userId: string;
    languageCode: string;
    skill: number | null;
    outcome: "MATCHED" | "CANCELLED" | "TIMED_OUT";
    queuedAt: Date;
    resolvedAt: Date;
    competitionId?: string;
  }) {
    return prisma.matchmakingRecord.create({
      data: {
        userId: input.userId,
        type: "QUICK",
        languageCode: input.languageCode,
        ratingAtQueue: input.skill,
        outcome: input.outcome,
        queuedAt: input.queuedAt,
        resolvedAt: input.resolvedAt,
        competitionId: input.competitionId ?? null,
      },
    });
  },

  /** The user's finished races, newest first. */
  async history(userId: string, skip: number, take: number) {
    const where = {
      userId,
      competition: { status: "COMPLETED" as const },
    };
    const [rows, total] = await prisma.$transaction([
      prisma.competitionParticipant.findMany({
        where,
        orderBy: { competition: { endedAt: "desc" } },
        skip,
        take,
        select: {
          status: true,
          finalPlace: true,
          ratingBefore: true,
          ratingAfter: true,
          results: {
            select: { attempt: { select: { result: { select: { wpm: true, accuracy: true } } } } },
          },
          competition: {
            select: {
              id: true,
              type: true,
              endedAt: true,
              _count: { select: { participants: true } },
              participants: {
                where: { finalPlace: 1 },
                select: {
                  user: { select: { username: true, profile: { select: { displayName: true } } } },
                },
              },
            },
          },
        },
      }),
      prisma.competitionParticipant.count({ where }),
    ]);
    return { rows, total };
  },

  /** A race and its standings, for one of its participants (null otherwise). */
  findResult(competitionId: string, userId: string) {
    return prisma.competition.findFirst({
      where: { id: competitionId, participants: { some: { userId } } },
      select: {
        id: true,
        type: true,
        status: true,
        startedAt: true,
        endedAt: true,
        settings: true,
        participants: {
          select: {
            status: true,
            finalPlace: true,
            user: {
              select: {
                username: true,
                profile: { select: { displayName: true, avatarUrl: true } },
              },
            },
            results: {
              select: {
                attempt: {
                  select: {
                    integrityStatus: true,
                    result: { select: { wpm: true, accuracy: true } },
                  },
                },
              },
            },
          },
        },
      },
    });
  },
};
