import type { AchievementPatch, AdminAchievement } from "@typinglab/shared";

import { prisma } from "../../services/database.js";
import { definedOnly } from "../../utils/http/filters.js";
import type { AuthContext } from "../../types/auth.js";
import { HttpError } from "../../utils/http-error.js";
import { invalidateAchievementCatalogue } from "../achievements/achievements.engine.js";
import { audit } from "./admin.audit.js";

/**
 * Achievement management (docs/ADMIN.md §4.4). Rules live in code; staff edit names,
 * descriptions, rewards, ordering and secrecy, and can retire an achievement (it stops
 * progressing and is hidden from players who haven't earned it). XP already awarded is
 * never taken back.
 */
export async function listAchievementsForAdmin(): Promise<AdminAchievement[]> {
  const rows = await prisma.achievement.findMany({
    orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
    include: { _count: { select: { users: { where: { unlockedAt: { not: null } } } } } },
  });
  return rows.map((row) => ({
    id: row.id,
    code: row.code,
    name: row.name,
    description: row.description,
    category: row.category,
    target: row.target,
    criteria: row.criteria,
    xpReward: row.xpReward,
    isSecret: row.isSecret,
    isActive: row.isActive,
    sortOrder: row.sortOrder,
    unlockedBy: row._count.users,
  }));
}

export async function updateAchievement(
  staff: AuthContext,
  id: string,
  patch: AchievementPatch,
): Promise<AdminAchievement> {
  const before = await prisma.achievement.findUnique({ where: { id } });
  if (!before) throw HttpError.notFound("Achievement");
  await prisma.$transaction(async (tx) => {
    await tx.achievement.update({ where: { id }, data: definedOnly(patch) });
    await audit(tx, {
      actorId: staff.userId,
      action: "achievement.update",
      targetType: "achievement",
      targetId: id,
      metadata: {
        code: before.code,
        changes: Object.fromEntries(
          Object.entries(patch).map(([key, value]) => [
            key,
            { from: before[key as keyof typeof patch], to: value },
          ]),
        ),
      },
    });
  });
  invalidateAchievementCatalogue();
  const updated = (await listAchievementsForAdmin()).find((row) => row.id === id);
  if (!updated) throw HttpError.notFound("Achievement");
  return updated;
}
