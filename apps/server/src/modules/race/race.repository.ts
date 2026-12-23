import {
  raceEffectOf,
  typingDisplaySchema,
  isSkinUnlocked,
  type RaceCharacter,
  type RaceUnlockStats,
  type RaceSettings,
  type RaceStanding,
} from "@typinglab/shared";

import { z } from "zod";

import { prisma } from "../../services/database.js";
import { friendIds } from "../social/social.repository.js";
import type { PlayerProfile } from "./race.room.js";

export interface StoredStanding extends RaceStanding {
  userId: string;
  attemptId: string | null;
}

/** Permanent race records. Live room state never touches the database. */
/** A finished race run a ghost can replay. */
export interface GhostRun {
  wpm: number;
  accuracy: number;
  /** [ms since the first keystroke, correct characters by then]. */
  points: [number, number][];
  displayName: string;
  character: RaceCharacter;
}

const speedSamplesSchema = z.array(z.object({ second: z.number(), wpm: z.number() }).loose());

/** Verified, completed race runs in a language (the source of ghosts and bot speeds). */
function raceRuns(language: string, userId?: string, since?: Date) {
  return {
    status: "COMPLETED" as const,
    integrityStatus: "VERIFIED" as const,
    context: "COMPETITION" as const,
    test: { languageCode: language },
    ...(userId !== undefined && { userId }),
    ...(since && { completedAt: { gte: since } }),
  };
}

export const raceRepository = {
  /** The player's accepted friends with active accounts. */
  async friends(userId: string) {
    const ids = await friendIds(userId);
    if (ids.length === 0) return [];
    const users = await prisma.user.findMany({
      where: { id: { in: ids }, status: "ACTIVE" },
      select: {
        id: true,
        username: true,
        profile: { select: { displayName: true, avatarUrl: true } },
      },
      orderBy: { username: "asc" },
    });
    return users.map((user) => ({
      id: user.id,
      username: user.username,
      displayName: user.profile?.displayName ?? user.username,
      avatarUrl: user.profile?.avatarUrl ?? null,
    }));
  },

  /** Races finished and won (against other people), and the fastest verified race. */
  async unlockStats(userId: string): Promise<RaceUnlockStats> {
    const [races, wins, best] = await Promise.all([
      prisma.competitionParticipant.count({
        where: { userId, status: "FINISHED", competition: { status: "COMPLETED" } },
      }),
      prisma.competitionParticipant.count({
        where: {
          userId,
          finalPlace: 1,
          competition: {
            status: "COMPLETED",
            participants: { some: { userId: { not: userId } } },
          },
        },
      }),
      prisma.typingResult.aggregate({
        where: {
          attempt: {
            userId,
            status: "COMPLETED",
            integrityStatus: "VERIFIED",
            context: "COMPETITION",
          },
        },
        _max: { wpm: true },
      }),
    ]);
    return { races, wins, bestWpm: Math.round((best._max.wpm ?? 0) * 10) / 10 };
  },

  /** Average speed of the player's last 10 races in the language (null with none). */
  async recentAverageWpm(userId: string, language: string): Promise<number | null> {
    const rows = await prisma.typingResult.findMany({
      where: { attempt: raceRuns(language, userId) },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: { wpm: true },
    });
    if (rows.length === 0) return null;
    return rows.reduce((sum, row) => sum + row.wpm, 0) / rows.length;
  },

  /**
   * The fastest race run: the player's own (`userId`), or anyone's since `since` other than
   * `excludeUserId`; or one given attempt. Null when there is none, or its speed samples are
   * unreadable.
   */
  async bestRun(query: {
    language: string;
    userId?: string;
    since?: Date;
    excludeUserId?: string;
    attemptId?: string;
  }): Promise<GhostRun | null> {
    const base = raceRuns(query.language, query.userId, query.since);
    const row = await prisma.typingResult.findFirst({
      where: {
        attempt:
          query.attemptId !== undefined
            ? { id: query.attemptId }
            : {
                ...base,
                // Someone else's run: an active, signed-up account whose profile is public
                // (guests can race their own).
                ...(query.excludeUserId !== undefined && {
                  userId: { not: query.excludeUserId },
                  user: { status: "ACTIVE", isGuest: false, profile: { visibility: "PUBLIC" } },
                }),
              },
      },
      orderBy: [{ wpm: "desc" }, { createdAt: "asc" }],
      select: {
        wpm: true,
        accuracy: true,
        speedSamples: true,
        attempt: {
          select: {
            user: {
              select: {
                username: true,
                profile: { select: { displayName: true } },
                settings: { select: { display: true } },
              },
            },
          },
        },
      },
    });
    if (!row) return null;
    const samples = speedSamplesSchema.safeParse(row.speedSamples);
    if (!samples.success || samples.data.length === 0) return null;
    // Cumulative net WPM at each moment gives the correct characters typed by then.
    const points = samples.data
      .filter((sample) => sample.second > 0)
      .map((sample): [number, number] => [
        Math.round(sample.second * 1000),
        Math.round((sample.wpm * 5 * sample.second) / 60),
      ]);
    if (points.length === 0) return null;
    const user = row.attempt.user;
    const display = typingDisplaySchema.parse(user.settings?.display ?? null);
    return {
      wpm: row.wpm,
      accuracy: Math.round(row.accuracy * 10) / 10,
      points,
      displayName: user.profile?.displayName ?? user.username,
      character: display.raceCharacter,
    };
  },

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
    // A colourway counts only once it's earned (a client can't simply claim one).
    const skin =
      user && display && display.raceSkin !== "classic"
        ? isSkinUnlocked(display.raceSkin, await this.unlockStats(user.id))
          ? display.raceSkin
          : "classic"
        : "classic";
    return (
      user &&
      display && {
        userId: user.id,
        username: user.username,
        displayName: user.profile?.displayName ?? user.username,
        avatarUrl: user.profile?.avatarUrl ?? null,
        character: display.raceCharacter,
        skin,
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
    /** A tournament match: unrated, filed under its tournament and round. */
    tournament?: { id: string; round: number } | null;
  }): Promise<string> {
    const ranked = input.visibility === "MATCH" && Boolean(input.seasonId) && !input.tournament;
    const competition = await prisma.competition.create({
      data: {
        type: input.tournament
          ? "TOURNAMENT"
          : ranked
            ? "RANKED"
            : input.visibility === "PRIVATE"
              ? "PRIVATE"
              : "QUICK",
        ...(input.tournament && {
          tournamentId: input.tournament.id,
          tournamentRound: input.tournament.round,
        }),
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
  /**
   * Each player's fastest verified race in the language before this one (`exclude`: the
   * attempts of this race). Players without one are left out.
   */
  async previousBests(
    players: { userId: string; attemptId: string | null }[],
    language: string,
  ): Promise<Map<string, number>> {
    const rows = await Promise.all(
      players.map(async ({ userId, attemptId }) => {
        const best = await prisma.typingResult.findFirst({
          where: {
            attempt: {
              ...raceRuns(language, userId),
              ...(attemptId !== null && { id: { not: attemptId } }),
            },
          },
          orderBy: { wpm: "desc" },
          select: { wpm: true },
        });
        return best ? ([userId, Math.round(best.wpm * 10) / 10] as const) : null;
      }),
    );
    return new Map(rows.filter((row) => row !== null));
  },

  /**
   * Wins in a row: the player's latest finished races against at least one other person
   * (races alone against bots or ghosts neither count nor break it), back to the first one
   * they didn't win. Looks at the last 50.
   */
  async winStreaks(userIds: string[]): Promise<Map<string, number>> {
    const entries = await Promise.all(
      userIds.map(async (userId) => {
        const rows = await prisma.competitionParticipant.findMany({
          where: { userId, competition: { status: "COMPLETED" } },
          orderBy: { competition: { endedAt: "desc" } },
          take: 50,
          select: {
            finalPlace: true,
            competition: { select: { _count: { select: { participants: true } } } },
          },
        });
        let streak = 0;
        for (const row of rows) {
          if (row.competition._count.participants < 2) continue;
          if (row.finalPlace !== 1) break;
          streak++;
        }
        return [userId, streak] as const;
      }),
    );
    return new Map(entries);
  },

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
      select: { id: true, content: true, title: true, attribution: true },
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
