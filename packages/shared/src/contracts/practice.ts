import { z } from "zod";

import { DIFFICULTIES, EXERCISE_TYPES } from "../constants/enums.js";
import { languageCodeSchema } from "./typing.js";
import { csvEnum, paginationQueryShape, sortQuery } from "./query.js";

export const exercisesQuerySchema = z.object({
  ...paginationQueryShape,
  sort: sortQuery(["title", "createdAt"], "title"),
  type: csvEnum(EXERCISE_TYPES).optional(),
  difficulty: csvEnum(DIFFICULTIES).optional(),
  language: languageCodeSchema.optional(),
});
export type ExercisesQuery = z.infer<typeof exercisesQuerySchema>;

export const exerciseSchema = z.object({
  id: z.uuid(),
  slug: z.string().nullable(),
  type: z.enum(EXERCISE_TYPES),
  title: z.string(),
  description: z.string().nullable(),
  languageCode: z.string(),
  difficulty: z.enum(DIFFICULTIES),
});
export type Exercise = z.infer<typeof exerciseSchema>;
