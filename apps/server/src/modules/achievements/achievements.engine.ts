import {
  ACHIEVEMENT_CATALOGUE,
  catalogueRecords,
  currentStreak,
  levelInfo,
  progressFromRace,
  progressFromTest,
  raceXp,
  testXp,
  type AchievementRule,
  type ProgressUpdate,
  type TestFacts,
  type XpGain,
} from "@typinglab/shared";

import { prisma } from "../../services/database.js";
import { NOT_IMPORTED } from "../tests/tests.repository.js";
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
  const existing = new Set(
    (await prisma.achievement.findMany({ select: { code: true } })).map((row) => row.code),
  );
  for (const { code, ...data } of catalogueRecords()) {
    // New achievements are created in full. Existing ones only take the rule from code:
    // names, rewards, ordering, secrecy and retirement are managed by staff.
    await prisma.achievement.upsert({
      where: { code },
      create: { code, ...data },
      update: { category: data.category, criteria: data.criteria, target: data.target },
    });
    if (!existing.has(code)) await backfill(code);
  }
  catalogue = null;
}

/** Counted rules whose progress keeps growing past the target, so siblings share it. */
const COUNTED = ["tests", "races", "wins", "podiums"] as const;

/**
 * A newly added counted achievement starts from the player's history, not from zero: its
 * progress is copied from an older achievement that counts the same thing (or, for time
 * typed, summed from verified results). Only progress is written; the unlock and its XP
 * come with the player's next event, through the usual conditional update.
 */
async function backfill(code: string): Promise<void> {
  const entry = ACHIEVEMENT_CATALOGUE.find((item) => item.code === code);
  if (!entry) return;
  const created = await prisma.achievement.findUnique({ where: { code }, select: { id: true } });
  if (!created) return;
  const kind = entry.rule.kind;
  if ((COUNTED as readonly string[]).includes(kind)) {
    const siblings = ACHIEVEMENT_CATALOGUE.filter(
      (item) => item.code !== code && item.rule.kind === kind,
    ).map((item) => item.code);
    if (siblings.length === 0) return;
    await prisma.$executeRaw`
      INSERT INTO user_achievements (user_id, achievement_id, progress)
      SELECT ua.user_id, ${created.id}::uuid, MAX(ua.progress)
      FROM user_achievements ua JOIN achievements a ON a.id = ua.achievement_id
      WHERE a.code = ANY(${siblings}) GROUP BY ua.user_id
      ON CONFLICT (user_id, achievement_id)
      DO UPDATE SET progress = GREATEST(user_achievements.progress, EXCLUDED.progress)`;
  } else if (kind === "practiceMinutes") {
    await prisma.$executeRaw`
      INSERT INTO user_achievements (user_id, achievement_id, progress)
      SELECT a.user_id, ${created.id}::uuid, LEAST(SUM(r.duration_ms) / 1000, 2000000000)::int
      FROM typing_attempts a JOIN typing_results r ON r.attempt_id = a.id
      WHERE a.status = 'COMPLETED' AND a.integrity_status = 'VERIFIED' AND a.user_id IS NOT NULL
        AND ${NOT_IMPORTED}
      GROUP BY a.user_id
      ON CONFLICT (user_id, achievement_id)
      DO UPDATE SET progress = GREATEST(user_achievements.progress, EXCLUDED.progress)`;
  }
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

type Unlocked = { code: string; name: string }[];
type Db = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

/** Catalogue codes whose rule is of one kind. */
function codesOf<K extends AchievementRule["kind"]>(
  kind: K,
): { code: string; rule: Extract<AchievementRule, { kind: K }> }[] {
  return ACHIEVEMENT_CATALOGUE.flatMap((entry) =>
    entry.rule.kind === kind
      ? [{ code: entry.code, rule: entry.rule as Extract<AchievementRule, { kind: K }> }]
      : [],
  );
}

/** Writes one update; returns the XP reward if it unlocked the achievement just now. */
async function write(
  tx: Db,
  userId: string,
  row: CatalogueRow,
  update: ProgressUpdate,
  now: Date,
): Promise<boolean> {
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
  return newly > 0;
}

/**
 * Applies progress updates and activity XP for one user in one transaction. Then the rules
 * that depend on the result (a level reached, the ultimate collection) are brought up to
 * date, a few rounds at most since their own rewards can unlock more. Returns what was
 * unlocked and the XP gained.
 */
async function apply(
  userId: string,
  updates: readonly ProgressUpdate[],
  now: Date,
  activityXp = 0,
): Promise<{ unlocked: Unlocked; xp: XpGain | null }> {
  const rows = await loadCatalogue();
  return prisma.$transaction(async (tx) => {
    const unlocked: Unlocked = [];
    let gained = activityXp;
    const run = async (batch: readonly ProgressUpdate[]) => {
      let earned = 0;
      for (const update of batch) {
        const row = rows.get(update.code);
        if (!row) continue; // not in this database's catalogue (yet), or retired
        if (await write(tx, userId, row, update, now)) {
          unlocked.push({ code: update.code, name: row.name });
          earned += row.xpReward;
        }
      }
      return earned;
    };
    gained += await run(updates);
    if (gained > 0) {
      await tx.userProfile.updateMany({ where: { userId }, data: { xp: { increment: gained } } });
    }
    for (let round = 0; round < 3; round++) {
      const profile = await tx.userProfile.findUnique({ where: { userId }, select: { xp: true } });
      const level = levelInfo(profile?.xp ?? 0).level;
      const have = new Set(
        (
          await tx.userAchievement.findMany({
            where: { userId, unlockedAt: { not: null } },
            select: { achievement: { select: { code: true } } },
          })
        ).map((entry) => entry.achievement.code),
      );
      const derived: ProgressUpdate[] = [
        ...codesOf("level")
          .filter(({ code }) => !have.has(code))
          .map(({ code }) => ({ code, set: level })),
        ...codesOf("collection")
          .filter(({ code }) => !have.has(code))
          .map(({ code, rule }) => ({
            code,
            set: rule.codes.filter((needed) => have.has(needed)).length,
          })),
      ];
      const earned = await run(derived);
      if (earned === 0) break;
      gained += earned;
      await tx.userProfile.updateMany({ where: { userId }, data: { xp: { increment: earned } } });
    }
    const after = await tx.userProfile.findUnique({ where: { userId }, select: { xp: true } });
    return {
      unlocked,
      xp: after && gained > 0 ? { gained, total: after.xp } : null,
    };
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
    FROM typing_attempts a
    WHERE user_id = ${userId}::uuid AND status = 'COMPLETED'
      AND integrity_status = 'VERIFIED' AND completed_at >= ${since} AND ${NOT_IMPORTED}`;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: zone }).format(now);
  return { days: rows.map((row) => row.day), today };
}

export async function streakOf(userId: string, now = new Date()): Promise<number> {
  const { days, today } = await activeDays(userId, now);
  return currentStreak(days, today);
}

/** What else a test did, for the rules that count it. */
export interface TestContext {
  /** The test was a daily or weekly challenge attempt. */
  challenge?: boolean;
  /** The test was an academy lesson exercise. */
  lesson?: boolean;
}

/** Counts for the challenge and lesson rules, read fresh (so they can't drift). */
async function contextUpdates(userId: string, context: TestContext): Promise<ProgressUpdate[]> {
  const updates: ProgressUpdate[] = [];
  if (context.challenge) {
    const passed = await prisma.challengeAttempt.findMany({
      where: { userId, passed: true },
      distinct: ["challengeId"],
      select: { challenge: { select: { period: true } } },
    });
    for (const { code, rule } of codesOf("challenges")) {
      const count = passed.filter(
        (entry) => !rule.period || entry.challenge.period === rule.period,
      ).length;
      updates.push({ code, set: count });
    }
  }
  if (context.lesson) {
    const done = await prisma.lessonProgress.count({ where: { userId, status: "COMPLETED" } });
    for (const { code } of codesOf("lessons")) updates.push({ code, set: done });
  }
  return updates;
}

/**
 * After a verified, scored test: achievements and XP. Never throws: achievements must not
 * fail a submission.
 */
export async function awardForTest(
  userId: string,
  facts: Omit<TestFacts, "streakDays">,
  now = new Date(),
  context: TestContext = {},
): Promise<{ unlocked: Unlocked; xp: XpGain | null }> {
  try {
    const streakDays = await streakOf(userId, now);
    const updates = [
      ...progressFromTest({ ...facts, streakDays }),
      ...(await contextUpdates(userId, context)),
    ];
    const xp = testXp({
      durationMs: facts.durationMs,
      accuracy: facts.accuracy,
      isPersonalBest: facts.isPersonalBest,
      streakDays,
    });
    return await apply(userId, updates, now, xp);
  } catch (error) {
    logger.error("Could not award test achievements", { error: String(error) });
    return { unlocked: [], xp: null };
  }
}

/** After a race's results are stored (once per race): achievements, rating trophies, XP. */
export async function awardForRace(
  competitionId: string,
  now = new Date(),
): Promise<Map<string, Unlocked>> {
  const unlocked = new Map<string, Unlocked>();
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
    const peaks = await prisma.competitionRating.groupBy({
      by: ["userId"],
      where: { userId: { in: participants.map((p) => p.userId) } },
      _max: { peakRating: true },
    });
    for (const participant of participants) {
      const verified = participant.results[0]?.attempt?.integrityStatus === "VERIFIED";
      const facts = {
        finished: participant.status === "FINISHED" && verified,
        place: participant.finalPlace,
        placedPlayers,
        participants: participants.length,
      };
      const peak = peaks.find((entry) => entry.userId === participant.userId)?._max.peakRating;
      const updates: ProgressUpdate[] = [
        ...progressFromRace(facts),
        ...(peak ? codesOf("rating").map(({ code }) => ({ code, set: Math.floor(peak) })) : []),
      ];
      const won = facts.place === 1 && facts.placedPlayers >= 2;
      const podium = facts.place !== null && facts.place <= 3 && facts.participants >= 3;
      const xp = facts.finished ? raceXp({ won, podium }) : 0;
      if (updates.length === 0 && xp === 0) continue;
      const earned = await apply(participant.userId, updates, now, xp);
      if (earned.unlocked.length > 0) unlocked.set(participant.userId, earned.unlocked);
    }
  } catch (error) {
    logger.error("Could not award race achievements", { competitionId, error: String(error) });
  }
  return unlocked;
}
