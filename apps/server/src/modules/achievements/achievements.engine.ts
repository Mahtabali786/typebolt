import {
  catalogueRecords,
  currentStreak,
  progressFromRace,
  progressFromTest,
  type ProgressUpdate,
  type TestFacts,
} from "@typinglab/shared";

import { prisma } from "../../services/database.js";
import { logger } from "../../utils/logger.js";

/**
 * Awards achievements from events (a scored test, a finished race). The rules are pure and
 * shared (packages/shared/src/achievements); this file applies their progress updates.
 *
 * Each event is applied once (a test is submitted once; a race finishes once), and an
 * achievement is unlocked by a conditional update (`unlocked_at IS NULL`), so its XP is
 * granted at most once even if two events race each other.
 */

interface CatalogueRow {
  id: string;
  name: string;
  target: number;
  xpReward: number;
}

let catalogue: Map<string, CatalogueRow> | null = null;

/** Writes the shared catalogue's rules to the database (idempotent; run at boot). */
export async function syncAchievementCatalogue(): Promise<void> {
  for (const { code, ...data } of catalogueRecords()) {
    // New achievements are created in full. Existing ones only take the rule from code:
    // names, rewards, ordering, secrecy and retirement are managed by staff.
    await prisma.achievement.upsert({
      where: { code },
      create: { code, ...data },
      update: { category: data.category, criteria: data.criteria, target: data.target },
    });
  }
  catalogue = null;
}

/** After staff edit an achievement: reload rewards and retirements on next use. */
export function invalidateAchievementCatalogue(): void {
  catalogue = null;
}

async function loadCatalogue(): Promise<Map<string, CatalogueRow>> {
  if (catalogue) return catalogue;
  // Retired achievements stop progressing.
  const rows = await prisma.achievement.findMany({
    where: { isActive: true },
    select: { id: true, code: true, name: true, target: true, xpReward: true },
  });
  catalogue = new Map(
    rows.map((row) => [
      row.code,
      { id: row.id, name: row.name, target: row.target ?? 1, xpReward: row.xpReward },
    ]),
  );
  return catalogue;
}

/** Applies progress updates for one user in one transaction; returns what was unlocked. */
async function apply(
  userId: string,
  updates: readonly ProgressUpdate[],
  now: Date,
): Promise<{ code: string; name: string }[]> {
  if (updates.length === 0) return [];
  const rows = await loadCatalogue();
  return prisma.$transaction(async (tx) => {
    const unlocked: { code: string; name: string }[] = [];
    let xp = 0;
    for (const update of updates) {
      const row = rows.get(update.code);
      if (!row) continue; // not in this database's catalogue (yet)
      if ("add" in update) {
        await tx.$executeRaw`
          INSERT INTO user_achievements (user_id, achievement_id, progress)
          VALUES (${userId}::uuid, ${row.id}::uuid, ${update.add})
          ON CONFLICT (user_id, achievement_id)
          DO UPDATE SET progress = user_achievements.progress + EXCLUDED.progress`;
      } else {
        const value = "set" in update ? update.set : 1;
        await tx.$executeRaw`
          INSERT INTO user_achievements (user_id, achievement_id, progress)
          VALUES (${userId}::uuid, ${row.id}::uuid, ${value})
          ON CONFLICT (user_id, achievement_id)
          DO UPDATE SET progress = GREATEST(user_achievements.progress, EXCLUDED.progress)`;
      }
      const newly = await tx.$executeRaw`
        UPDATE user_achievements SET unlocked_at = ${now}
        WHERE user_id = ${userId}::uuid AND achievement_id = ${row.id}::uuid
          AND unlocked_at IS NULL AND progress >= ${row.target}`;
      if (newly > 0) {
        unlocked.push({ code: update.code, name: row.name });
        xp += row.xpReward;
      }
    }
    if (xp > 0) {
      await tx.userProfile.updateMany({ where: { userId }, data: { xp: { increment: xp } } });
    }
    return unlocked;
  });
}

/** Days with a verified test, as local dates in the user's time zone (last ~13 months). */
export async function activeDays(
  userId: string,
  now: Date,
): Promise<{ days: string[]; today: string }> {
  const preferences = await prisma.userPreferences.findUnique({
    where: { userId },
    select: { timeZone: true },
  });
  const zone = preferences?.timeZone ?? "UTC";
  const since = new Date(now.getTime() - 400 * 86_400_000);
  const rows = await prisma.$queryRaw<{ day: string }[]>`
    SELECT DISTINCT to_char(completed_at AT TIME ZONE ${zone}, 'YYYY-MM-DD') AS day
    FROM typing_attempts
    WHERE user_id = ${userId}::uuid AND status = 'COMPLETED'
      AND integrity_status = 'VERIFIED' AND completed_at >= ${since}`;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: zone }).format(now);
  return { days: rows.map((row) => row.day), today };
}

export async function streakOf(userId: string, now = new Date()): Promise<number> {
  const { days, today } = await activeDays(userId, now);
  return currentStreak(days, today);
}

/** After a verified, scored test. Never throws: achievements must not fail a submission. */
export async function awardForTest(
  userId: string,
  facts: Omit<TestFacts, "streakDays">,
  now = new Date(),
): Promise<{ code: string; name: string }[]> {
  try {
    const streakDays = await streakOf(userId, now);
    return await apply(userId, progressFromTest({ ...facts, streakDays }), now);
  } catch (error) {
    logger.error("Could not award test achievements", { error: String(error) });
    return [];
  }
}

/** After a race's results are stored (once per race). Never throws. */
/** Awards race achievements; returns what each player unlocked (empty on failure). */
export async function awardForRace(
  competitionId: string,
  now = new Date(),
): Promise<Map<string, { code: string; name: string }[]>> {
  const unlocked = new Map<string, { code: string; name: string }[]>();
  try {
    const participants = await prisma.competitionParticipant.findMany({
      where: { competitionId },
      select: {
        userId: true,
        status: true,
        finalPlace: true,
        results: { select: { attempt: { select: { integrityStatus: true } } } },
      },
    });
    const placedPlayers = participants.filter((p) => p.finalPlace !== null).length;
    for (const participant of participants) {
      const verified = participant.results[0]?.attempt?.integrityStatus === "VERIFIED";
      const updates = progressFromRace({
        finished: participant.status === "FINISHED" && verified,
        place: participant.finalPlace,
        placedPlayers,
        participants: participants.length,
      });
      const earned = await apply(participant.userId, updates, now);
      if (earned.length > 0) unlocked.set(participant.userId, earned);
    }
  } catch (error) {
    logger.error("Could not award race achievements", { competitionId, error: String(error) });
  }
  return unlocked;
}
