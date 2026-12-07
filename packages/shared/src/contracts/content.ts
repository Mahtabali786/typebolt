import { z } from "zod";

import { lessonExerciseConfigSchema } from "../academy/exercises.js";
import { EXAM_ERROR_MODES, EXAM_SPEED_BASES } from "../academy/exams.js";
import {
  COURSE_CATEGORIES,
  DIFFICULTIES,
  EXERCISE_TYPES,
  LESSON_KINDS,
  PASSAGE_KINDS,
  TEXT_DIRECTIONS,
} from "../constants/enums.js";
import { CUSTOM_TEXT_MAX } from "../text/setup.js";
import { isoDateTime } from "./api.js";
import { paginationQueryShape, slugParam } from "./query.js";

/**
 * Admin content management (docs/ACADEMY.md §5). Every write is validated here, audited
 * on the server and clears the public content cache. PATCH bodies are partial: the server
 * merges them into the stored item and validates the result with the full schema.
 */

export const CONTENT_RESOURCES = [
  "languages",
  "word-sets",
  "passages",
  "courses",
  "lessons",
  "exams",
] as const;
export type ContentResource = (typeof CONTENT_RESOURCES)[number];

export const contentListQuerySchema = z.object({
  ...paginationQueryShape,
  /** Case-insensitive match on title, name or slug. */
  q: z.string().trim().max(100).optional(),
  language: z.string().max(10).optional(),
  /** Lessons only: the course to list. */
  courseId: z.uuid().optional(),
  /** Passages only. */
  kind: z.enum(PASSAGE_KINDS).optional(),
});
export type ContentListQuery = z.infer<typeof contentListQuerySchema>;

export const contentIdParamsSchema = z.object({ id: z.uuid() });
export const languageParamsSchema = z.object({ code: z.string().regex(/^[a-z]{2,3}$/) });

/**
 * A PATCH schema: every field optional and without its default, so an omitted field keeps
 * its stored value instead of being reset.
 */
function patchOf<S extends z.ZodRawShape>(shape: S) {
  const fields = Object.fromEntries(
    Object.entries(shape).map(([key, field]) => [
      key,
      ((field instanceof z.ZodDefault ? field.unwrap() : field) as z.ZodType).optional(),
    ]),
  );
  return z.strictObject(fields) as unknown as z.ZodObject<
    { [K in keyof S]: z.ZodOptional<S[K] extends z.ZodDefault<infer T> ? T : S[K]> },
    z.core.$strict
  >;
}

const text = (max: number) => z.string().trim().min(1).max(max);
const optionalText = (max: number) => z.string().trim().max(max).nullable().default(null);
const languageCode = z.string().regex(/^[a-z]{2,3}$/, "Use an ISO 639 code such as en or ur");

// --- Languages -----------------------------------------------------------------------------

export const languageInputSchema = z.strictObject({
  code: languageCode,
  name: text(60),
  nativeName: text(60),
  direction: z.enum(TEXT_DIRECTIONS).default("LTR"),
  isActive: z.boolean().default(true),
});
export type LanguageInput = z.infer<typeof languageInputSchema>;
export const languagePatchSchema = patchOf(languageInputSchema.omit({ code: true }).shape);

export const adminLanguageSchema = languageInputSchema.extend({
  usage: z.object({
    wordSets: z.number().int(),
    passages: z.number().int(),
    courses: z.number().int(),
    exams: z.number().int(),
  }),
});
export type AdminLanguage = z.infer<typeof adminLanguageSchema>;

// --- Word sets -----------------------------------------------------------------------------

export const wordSetInputSchema = z.strictObject({
  slug: slugParam,
  name: text(100),
  languageCode,
  difficulty: z.enum(DIFFICULTIES).default("BEGINNER"),
  words: z
    .array(z.string().trim().min(1).max(60).regex(/^\S+$/, "Words cannot contain spaces"))
    .min(1)
    .max(5000),
  isActive: z.boolean().default(true),
});
export type WordSetInput = z.infer<typeof wordSetInputSchema>;
export const wordSetPatchSchema = patchOf(wordSetInputSchema.shape);

export const adminWordSetSchema = wordSetInputSchema.extend({
  id: z.uuid(),
  updatedAt: isoDateTime,
});
export type AdminWordSet = z.infer<typeof adminWordSetSchema>;

// --- Passages ------------------------------------------------------------------------------

export const passageInputSchema = z.strictObject({
  slug: slugParam.nullable().default(null),
  languageCode,
  kind: z.enum(PASSAGE_KINDS),
  title: optionalText(200),
  content: z.string().trim().min(1).max(CUSTOM_TEXT_MAX),
  attribution: optionalText(200),
  /** CODE passages: "typescript", "python", ... */
  codeLanguage: optionalText(40),
  difficulty: z.enum(DIFFICULTIES).default("INTERMEDIATE"),
  isActive: z.boolean().default(true),
});
export type PassageInput = z.infer<typeof passageInputSchema>;
export const passagePatchSchema = patchOf(passageInputSchema.shape);

export const adminPassageSchema = passageInputSchema.extend({
  id: z.uuid(),
  updatedAt: isoDateTime,
});
export type AdminPassage = z.infer<typeof adminPassageSchema>;

// --- Courses -------------------------------------------------------------------------------

export const courseInputSchema = z.strictObject({
  slug: slugParam,
  title: text(120),
  description: text(1000),
  category: z.enum(COURSE_CATEGORIES),
  level: z.enum(DIFFICULTIES),
  languageCode,
  position: z.number().int().min(0).max(10_000),
  isPublished: z.boolean().default(false),
});
export type CourseInput = z.infer<typeof courseInputSchema>;
export const coursePatchSchema = patchOf(courseInputSchema.shape);

export const adminCourseSchema = courseInputSchema.extend({
  id: z.uuid(),
  lessonCount: z.number().int(),
  updatedAt: isoDateTime,
});
export type AdminCourse = z.infer<typeof adminCourseSchema>;

// --- Lessons and their exercises -----------------------------------------------------------

export const exerciseInputSchema = z.strictObject({
  /** Present for an existing exercise; omitted to add one. */
  id: z.uuid().optional(),
  title: text(120),
  description: optionalText(500),
  type: z.enum(EXERCISE_TYPES),
  difficulty: z.enum(DIFFICULTIES).default("BEGINNER"),
  /** Required when the config's source is "passage". */
  passageId: z.uuid().nullable().default(null),
  config: lessonExerciseConfigSchema,
});
export type ExerciseInput = z.infer<typeof exerciseInputSchema>;

export const lessonInputSchema = z
  .strictObject({
    courseId: z.uuid(),
    slug: slugParam,
    unit: z.number().int().min(1).max(100),
    position: z.number().int().min(1).max(100),
    kind: z.enum(LESSON_KINDS).default("LESSON"),
    title: text(120),
    description: optionalText(500),
    instructions: z.string().trim().max(5000).default(""),
    tips: z.array(text(300)).max(10).default([]),
    newKeys: z.array(z.string().min(1).max(4)).max(40).default([]),
    focusKeys: z.array(z.string().min(1).max(4)).max(40).default([]),
    targetWpm: z.number().int().min(1).max(300).nullable().default(null),
    targetAccuracy: z.number().min(1).max(100).nullable().default(null),
    timeLimitSeconds: z.number().int().min(10).max(3600).nullable().default(null),
    isPublished: z.boolean().default(false),
    /** In playing order; the array replaces the lesson's exercises. */
    exercises: z.array(exerciseInputSchema).min(1).max(20),
  })
  .superRefine((lesson, ctx) => {
    lesson.exercises.forEach((exercise, index) => {
      if (exercise.config.source === "passage" && !exercise.passageId) {
        ctx.addIssue({
          code: "custom",
          path: ["exercises", index, "passageId"],
          message: "Choose the passage this exercise types",
        });
      }
    });
  });
export type LessonInput = z.infer<typeof lessonInputSchema>;
export const lessonPatchSchema = patchOf(lessonInputSchema.shape);

export const adminLessonSchema = z.object({
  ...lessonInputSchema.shape,
  id: z.uuid(),
  exercises: z.array(
    exerciseInputSchema.extend({ id: z.uuid(), position: z.number().int(), isActive: z.boolean() }),
  ),
  updatedAt: isoDateTime,
});
export type AdminLesson = z.infer<typeof adminLessonSchema>;

// --- Examination templates -----------------------------------------------------------------

const examShape = {
  slug: slugParam,
  title: text(120),
  description: text(1000),
  languageCode,
  difficulty: z.enum(DIFFICULTIES).default("INTERMEDIATE"),
  durationSeconds: z.number().int().min(30).max(3600),
  /** A fixed passage, or a random active passage of `passageKind` for each sitting. */
  passageId: z.uuid().nullable().default(null),
  passageKind: z.enum(PASSAGE_KINDS).nullable().default(null),
  minWpm: z.number().min(0).max(300).nullable().default(null),
  speedBasis: z.enum(EXAM_SPEED_BASES).default("NET"),
  minAccuracy: z.number().min(0).max(100).nullable().default(null),
  maxErrors: z.number().int().min(0).max(10_000).nullable().default(null),
  errorMode: z.enum(EXAM_ERROR_MODES).default("UNCORRECTED"),
  requireCompletion: z.boolean().default(false),
  allowBackspace: z.boolean().default(true),
  showLiveStats: z.boolean().default(false),
  maxAttemptsPerDay: z.number().int().min(1).max(100).nullable().default(null),
  isPublished: z.boolean().default(false),
  position: z.number().int().min(0).max(10_000).default(0),
};

export const examInputSchema = z.strictObject(examShape).superRefine((exam, ctx) => {
  if ((exam.passageId === null) === (exam.passageKind === null)) {
    ctx.addIssue({
      code: "custom",
      path: ["passageId"],
      message: "Choose either a fixed passage or a passage kind",
    });
  }
  const hasCriterion =
    exam.minWpm !== null ||
    exam.minAccuracy !== null ||
    exam.maxErrors !== null ||
    exam.requireCompletion;
  if (!hasCriterion) {
    ctx.addIssue({
      code: "custom",
      path: ["minWpm"],
      message: "Set at least one passing criterion",
    });
  }
});
export type ExamInput = z.infer<typeof examInputSchema>;
export const examPatchSchema = patchOf(examShape);

export const adminExamSchema = z.object({
  ...examShape,
  id: z.uuid(),
  attemptCount: z.number().int(),
  updatedAt: isoDateTime,
});
export type AdminExam = z.infer<typeof adminExamSchema>;
