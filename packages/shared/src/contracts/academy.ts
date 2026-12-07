import { z } from "zod";

import { examCheckSchema } from "../academy/exams.js";
import {
  COURSE_CATEGORIES,
  DIFFICULTIES,
  EXERCISE_TYPES,
  LESSON_KINDS,
} from "../constants/enums.js";
import { testSetupSchema } from "../text/setup.js";
import { isoDateTime } from "./api.js";
import { csvEnum, slugParam } from "./query.js";
import { languageCodeSchema } from "./typing.js";

/** Typing Academy: courses, lessons, exercises and examinations (docs/ACADEMY.md). */

// --- Courses -------------------------------------------------------------------------------

export const coursesQuerySchema = z.object({
  language: languageCodeSchema.optional(),
  category: csvEnum(COURSE_CATEGORIES).optional(),
  level: csvEnum(DIFFICULTIES).optional(),
});
export type CoursesQuery = z.infer<typeof coursesQuerySchema>;

export const courseParamsSchema = z.object({ slug: slugParam });
export const lessonParamsSchema = z.object({ slug: slugParam, lesson: slugParam });
export const exerciseParamsSchema = z.object({ exerciseId: z.uuid() });

export const LESSON_STATUSES = ["LOCKED", "AVAILABLE", "IN_PROGRESS", "COMPLETED"] as const;
export type LessonStatus = (typeof LESSON_STATUSES)[number];

/** Signed-in users' progress through a course; null for visitors. */
const courseProgressSchema = z
  .object({ completed: z.number().int().nonnegative(), total: z.number().int().nonnegative() })
  .nullable();

export const courseSummarySchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  title: z.string(),
  description: z.string(),
  category: z.enum(COURSE_CATEGORIES),
  level: z.enum(DIFFICULTIES),
  languageCode: z.string(),
  lessonCount: z.number().int().nonnegative(),
  progress: courseProgressSchema,
});
export type CourseSummary = z.infer<typeof courseSummarySchema>;

export const lessonOutlineSchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  unit: z.number().int(),
  position: z.number().int(),
  kind: z.enum(LESSON_KINDS),
  title: z.string(),
  description: z.string().nullable(),
  newKeys: z.array(z.string()),
  targetWpm: z.number().int().nullable(),
  targetAccuracy: z.number().nullable(),
  exerciseCount: z.number().int().nonnegative(),
  /** Visitors see every lesson as AVAILABLE; signing in is needed to play one. */
  status: z.enum(LESSON_STATUSES),
});
export type LessonOutline = z.infer<typeof lessonOutlineSchema>;

export const courseDetailSchema = courseSummarySchema.extend({
  lessons: z.array(lessonOutlineSchema),
});
export type CourseDetail = z.infer<typeof courseDetailSchema>;

// --- Lessons -------------------------------------------------------------------------------

export const exerciseTargetsSchema = z.object({
  wpm: z.number().nullable(),
  accuracy: z.number().nullable(),
});
export type ExerciseTargets = z.infer<typeof exerciseTargetsSchema>;

export const lessonExerciseSchema = z.object({
  id: z.uuid(),
  position: z.number().int(),
  type: z.enum(EXERCISE_TYPES),
  title: z.string(),
  description: z.string().nullable(),
  targets: exerciseTargetsSchema,
  /** Rules shown before starting. */
  rules: z.object({
    stopOnError: z.boolean(),
    noBackspace: z.boolean(),
    timeLimitSeconds: z.number().int(),
  }),
  /** The user's best verified run; null for visitors and untried exercises. */
  best: z.object({ passed: z.boolean(), wpm: z.number(), accuracy: z.number() }).nullable(),
});
export type LessonExercise = z.infer<typeof lessonExerciseSchema>;

const lessonLinkSchema = z.object({ slug: z.string(), title: z.string() }).nullable();

export const lessonDetailSchema = lessonOutlineSchema.extend({
  course: z.object({ slug: z.string(), title: z.string(), languageCode: z.string() }),
  /** Plain text; paragraphs are separated by blank lines. */
  instructions: z.string(),
  tips: z.array(z.string()),
  focusKeys: z.array(z.string()),
  exercises: z.array(lessonExerciseSchema),
  previous: lessonLinkSchema,
  next: lessonLinkSchema,
});
export type LessonDetail = z.infer<typeof lessonDetailSchema>;

/** An issued lesson exercise: a typing test the client plays and submits like any other. */
export const lessonSessionSchema = z.object({
  attemptId: z.uuid(),
  seed: z.number().int(),
  setup: testSetupSchema,
  expiresAt: isoDateTime,
  exercise: z.object({ id: z.uuid(), title: z.string(), targets: exerciseTargetsSchema }),
});
export type LessonSession = z.infer<typeof lessonSessionSchema>;

/** The verdict on a submitted lesson exercise (part of the submission response). */
export const lessonOutcomeSchema = z.object({
  exerciseId: z.uuid(),
  targets: exerciseTargetsSchema,
  passed: z.boolean(),
  /** This submission completed the lesson (every exercise passed). */
  lessonCompleted: z.boolean(),
  status: z.enum(LESSON_STATUSES),
});
export type LessonOutcome = z.infer<typeof lessonOutcomeSchema>;

// --- Examination verdicts ----------------------------------------------------------------

/** The verdict on a submitted exam (part of the submission response). */
export const examOutcomeSchema = z.object({
  slug: z.string(),
  passed: z.boolean(),
  checks: z.array(examCheckSchema),
});
export type ExamOutcome = z.infer<typeof examOutcomeSchema>;
