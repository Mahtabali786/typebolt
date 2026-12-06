import { z } from "zod";

import { COURSE_CATEGORIES, DIFFICULTIES, LESSON_KINDS } from "../constants/enums.js";
import { csvEnum, slugParam } from "./query.js";
import { languageCodeSchema } from "./typing.js";

export const coursesQuerySchema = z.object({
  language: languageCodeSchema.optional(),
  category: csvEnum(COURSE_CATEGORIES).optional(),
});
export type CoursesQuery = z.infer<typeof coursesQuerySchema>;

export const courseParamsSchema = z.object({ slug: slugParam });

export const courseSummarySchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  title: z.string(),
  description: z.string(),
  category: z.enum(COURSE_CATEGORIES),
  level: z.enum(DIFFICULTIES),
  languageCode: z.string(),
  lessonCount: z.number().int().nonnegative(),
});
export type CourseSummary = z.infer<typeof courseSummarySchema>;

export const lessonOutlineSchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  unit: z.number().int(),
  position: z.number().int(),
  kind: z.enum(LESSON_KINDS),
  title: z.string(),
  newKeys: z.array(z.string()),
  targetWpm: z.number().int().nullable(),
  targetAccuracy: z.number().nullable(),
});

export const courseDetailSchema = courseSummarySchema.extend({
  lessons: z.array(lessonOutlineSchema),
});
export type CourseDetail = z.infer<typeof courseDetailSchema>;
