import {
  RATING,
  rateRace,
  seasonQuarter,
  seasonStartRating,
  type RatingChange,
} from "@typinglab/shared";

import { prisma } from "../../services/database.js";

/**
 * Applies the Elo changes of one ranked race (rating rules: packages/shared/src/rating).
 *
 * Exactly once: the race is claimed by setting `competitions.rated_at` in the same
 * transaction that writes the ratings, and only a COMPLETED, RANKED, not-yet-rated race can
 * be claimed. A second call (a retry, a duplicate event, another process) changes nothing
 * and returns null. Rating rows are locked in a fixed order (by user id), so two races
 * finishing at once can't lose an update.
 */
export async function rateCompetition(
  competitionId: string,
  now = new Date(),
): Promise<RatingChange[] | null> {
  return prisma.$transaction(async (tx) => {
    const claimed = await tx.$queryRaw<{ season_id: string | null }[]>`
      UPDATE competitions SET rated_at = ${now}
      WHERE id = ${competitionId}::uuid AND status = 'COMPLETED' AND type = 'RANKED'
        AND rated_at IS NULL AND season_id IS NOT NULL
      RETURNING season_id`;
    const seasonId = claimed[0]?.season_id;
    if (!seasonId) return null;

    const participants = await tx.competitionParticipant.findMany({
      where: { competitionId },
      select: { id: true, userId: true, status: true, finalPlace: true },
      orderBy: { userId: "asc" },
    });
    if (participants.length < 2) return [];
    const userIds = participants.map((participant) => participant.userId);

    // A first race this season starts half way back from last season's rating.
    const season = await tx.season.findUniqueOrThrow({
      where: { id: seasonId },
      select: { number: true },
    });
    const previous = await tx.competitionRating.findMany({
      where: { userId: { in: userIds }, season: { number: season.number - 1 } },
      select: { userId: true, rating: true },
    });
    const carried = new Map(previous.map((row) => [row.userId, row.rating]));
    await tx.competitionRating.createMany({
      data: userIds.map((userId) => {
        const rating = seasonStartRating(carried.get(userId));
        return { userId, seasonId, rating, peakRating: rating };
      }),
      skipDuplicates: true,
    });
    const rows = await tx.$queryRaw<
      { user_id: string; rating: number; games_played: number; peak_rating: number }[]
    >`
      SELECT user_id, rating, games_played, peak_rating FROM competition_ratings
      WHERE season_id = ${seasonId}::uuid AND user_id = ANY(${userIds}::uuid[])
      ORDER BY user_id
      FOR UPDATE`;
    const current = new Map(rows.map((row) => [row.user_id, row]));

    const changes = rateRace(
      participants.map((participant) => ({
        key: participant.userId,
        rating: current.get(participant.userId)?.rating ?? RATING.initial,
        gamesPlayed: current.get(participant.userId)?.games_played ?? 0,
        // Left, did not finish and unverified runs are unplaced: they lose to the placed.
        place: participant.status === "LEFT" ? null : participant.finalPlace,
      })),
    );

    for (const change of changes) {
      const row = current.get(change.key);
      await tx.competitionRating.update({
        where: { userId_seasonId: { userId: change.key, seasonId } },
        data: {
          rating: change.after,
          gamesPlayed: { increment: 1 },
          peakRating: Math.max(row?.peak_rating ?? RATING.initial, change.after),
        },
      });
      await tx.competitionParticipant.update({
        where: { competitionId_userId: { competitionId, userId: change.key } },
        data: { ratingBefore: change.before, ratingAfter: change.after },
      });
    }
    return changes;
  });
}

const seasonSelect = { id: true, number: true, name: true, endsAt: true } as const;

/**
 * The season active at `instant`, for new ranked races. When the last one has ended, the
 * next opens by itself (a calendar quarter): ranked races never go unrated for want of one.
 */
export async function findActiveSeason(instant = new Date()) {
  const where = { startsAt: { lte: instant }, endsAt: { gt: instant } };
  const active = await prisma.season.findFirst({
    where,
    orderBy: { startsAt: "desc" },
    select: seasonSelect,
  });
  if (active) return active;
  const latest = await prisma.season.findFirst({
    orderBy: { number: "desc" },
    select: { number: true, endsAt: true },
  });
  // Only forwards: a past instant (or one before the first season) has no season.
  if (latest && latest.endsAt > instant) return null;
  const number = (latest?.number ?? 0) + 1;
  try {
    return await prisma.season.create({
      data: {
        number,
        name: `Season ${String(number)}`,
        ...seasonQuarter(instant),
        // Never before the last one ended.
        ...(latest &&
          latest.endsAt > seasonQuarter(instant).startsAt && { startsAt: latest.endsAt }),
      },
      select: seasonSelect,
    });
  } catch {
    // Another request opened it first (season numbers are unique).
    return prisma.season.findFirst({ where, orderBy: { startsAt: "desc" }, select: seasonSelect });
  }
}
