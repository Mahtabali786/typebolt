import { z } from "zod";

import { showcaseSchema } from "../achievements/progression.js";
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

/** The signed-in player's progression: XP (level derives from it), achievements, showcase. */
export const progressionSchema = z.object({
  xp: z.number().int(),
  streakDays: z.number().int(),
  achievements: z.array(userAchievementSchema),
  showcase: showcaseSchema,
});
export type ProgressionDto = z.infer<typeof progressionSchema>;

/** What a result or race earned: the XP gained and the new total (for level-ups). */
export const xpGainSchema = z.object({ gained: z.number().int(), total: z.number().int() });
export type XpGain = z.infer<typeof xpGainSchema>;
