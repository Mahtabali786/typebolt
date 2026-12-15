import {
  levelInfo,
  parseShowcase,
  sanitizeShowcase,
  type AchievementDto,
  type ProgressionDto,
  type Showcase,
  type UserAchievementDto,
} from "@typinglab/shared";

import { HttpError } from "../../utils/http-error.js";
import { streakOf } from "./achievements.engine.js";

import { achievementsRepository } from "./achievements.repository.js";

interface AchievementRow {
  code: string;
  name: string;
  description: string;
  category: AchievementDto["category"];
  target: number | null;
  xpReward: number;
}

function toDto(row: AchievementRow): AchievementDto {
  return {
    code: row.code,
    name: row.name,
    description: row.description,
    category: row.category,
    target: row.target,
    xpReward: row.xpReward,
  };
}

export async function listAchievements(): Promise<AchievementDto[]> {
  return (await achievementsRepository.listVisible()).map(toDto);
}

export async function listUserAchievements(userId: string): Promise<UserAchievementDto[]> {
  const rows = await achievementsRepository.listForUser(userId);
  return rows.map((row) => {
    const mine = row.users[0];
    return {
      ...toDto(row),
      progress: mine?.progress ?? 0,
      unlockedAt: mine?.unlockedAt?.toISOString() ?? null,
    };
  });
}

/** Level (from XP), achievements, streak and showcase: the gallery's data. */
export async function getProgression(userId: string): Promise<ProgressionDto> {
  const [profile, achievements, streakDays] = await Promise.all([
    achievementsRepository.profile(userId),
    listUserAchievements(userId),
    streakOf(userId),
  ]);
  if (!profile) throw HttpError.notFound("Profile");
  const unlocked = new Set(achievements.flatMap((row) => (row.unlockedAt ? [row.code] : [])));
  return {
    xp: profile.xp,
    streakDays,
    achievements,
    showcase: sanitizeShowcase(
      parseShowcase(profile.showcase),
      levelInfo(profile.xp).level,
      unlocked,
    ),
  };
}

/** Saves the showcase, refusing anything not unlocked yet. */
export async function saveShowcase(userId: string, wanted: Showcase): Promise<Showcase> {
  const progression = await getProgression(userId);
  const unlocked = new Set(
    progression.achievements.flatMap((row) => (row.unlockedAt ? [row.code] : [])),
  );
  const showcase = sanitizeShowcase(wanted, levelInfo(progression.xp).level, unlocked);
  const refused =
    (["title", "frame", "avatar", "banner"] as const).some(
      (slot) => wanted[slot] !== null && showcase[slot] === null,
    ) || showcase.featured.length !== new Set(wanted.featured).size;
  if (refused) throw new HttpError("BAD_REQUEST", "That reward isn't unlocked yet");
  await achievementsRepository.saveShowcase(userId, showcase);
  return showcase;
}
