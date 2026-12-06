import type { AchievementDto, UserAchievementDto } from "@typinglab/shared";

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
