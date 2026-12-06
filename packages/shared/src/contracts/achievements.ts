import { z } from "zod";

import { ACHIEVEMENT_CATEGORIES } from "../constants/enums.js";
import { isoDateTime } from "./api.js";

export const achievementSchema = z.object({
  code: z.string(),
  name: z.string(),
  description: z.string(),
  category: z.enum(ACHIEVEMENT_CATEGORIES),
  target: z.number().int().nullable(),
  xpReward: z.number().int(),
});
export type AchievementDto = z.infer<typeof achievementSchema>;

export const userAchievementSchema = achievementSchema.extend({
  progress: z.number().int(),
  unlockedAt: isoDateTime.nullable(),
});
export type UserAchievementDto = z.infer<typeof userAchievementSchema>;
