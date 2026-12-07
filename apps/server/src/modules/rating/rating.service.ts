import { RATING, rateRace, type RatingChange } from "@typinglab/shared";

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

    await tx.competitionRating.createMany({
      data: userIds.map((userId) => ({ userId, seasonId, rating: RATING.initial })),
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

/** The season active at `instant`, for new ranked races. */
export function findActiveSeason(instant = new Date()) {
  return prisma.season.findFirst({
    where: { startsAt: { lte: instant }, endsAt: { gt: instant } },
    orderBy: { startsAt: "desc" },
    select: { id: true, number: true, name: true, endsAt: true },
  });
}
