import { z } from "zod";

import { examCriteriaSchema, examCheckSchema } from "../academy/exams.js";
import { ATTEMPT_STATUSES, DIFFICULTIES, PASSAGE_KINDS } from "../constants/enums.js";
import { testSetupSchema } from "../text/setup.js";
import { isoDateTime } from "./api.js";
import { csvEnum, slugParam } from "./query.js";
import { INTEGRITY_STATUSES, resultSummarySchema } from "./tests.js";
import { languageCodeSchema } from "./typing.js";

/** Examination simulator: catalogue, sittings and result reports (docs/ACADEMY.md). */

export const examsQuerySchema = z.object({
  language: languageCodeSchema.optional(),
  difficulty: csvEnum(DIFFICULTIES).optional(),
});
export type ExamsQuery = z.infer<typeof examsQuerySchema>;

export const examParamsSchema = z.object({ slug: slugParam });

export const examSummarySchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  title: z.string(),
  description: z.string(),
  languageCode: z.string(),
  difficulty: z.enum(DIFFICULTIES),
  criteria: examCriteriaSchema,
  allowBackspace: z.boolean(),
  showLiveStats: z.boolean(),
  maxAttemptsPerDay: z.number().int().nullable(),
  /** The fixed passage's title, or the kind a random passage is drawn from. */
  passage: z.object({ kind: z.enum(PASSAGE_KINDS), title: z.string().nullable() }),
});
export type ExamSummary = z.infer<typeof examSummarySchema>;

export const examAttemptItemSchema = z.object({
  attemptId: z.uuid(),
  exam: z.object({ slug: z.string(), title: z.string() }),
  passed: z.boolean().nullable(),
  wpm: z.number().nullable(),
  accuracy: z.number().nullable(),
  integrity: z.enum(INTEGRITY_STATUSES),
  startedAt: isoDateTime,
  completedAt: isoDateTime.nullable(),
});
export type ExamAttemptItem = z.infer<typeof examAttemptItemSchema>;

export const examDetailSchema = examSummarySchema.extend({
  /** Signed-in users only: sittings today and how many remain (null when unlimited). */
  attempts: z
    .object({
      today: z.number().int().nonnegative(),
      remainingToday: z.number().int().nonnegative().nullable(),
      recent: z.array(examAttemptItemSchema),
    })
    .nullable(),
});
export type ExamDetail = z.infer<typeof examDetailSchema>;

export const examSessionSchema = z.object({
  attemptId: z.uuid(),
  seed: z.number().int(),
  setup: testSetupSchema,
  expiresAt: isoDateTime,
  exam: z.object({
    slug: z.string(),
    title: z.string(),
    criteria: examCriteriaSchema,
    showLiveStats: z.boolean(),
    passageTitle: z.string().nullable(),
  }),
});
export type ExamSession = z.infer<typeof examSessionSchema>;

/** The full result report for one sitting (owner only). */
export const examReportSchema = z.object({
  attemptId: z.uuid(),
  exam: z.object({ slug: z.string(), title: z.string(), description: z.string() }),
  criteria: examCriteriaSchema,
  status: z.enum(ATTEMPT_STATUSES),
  passed: z.boolean().nullable(),
  checks: z.array(examCheckSchema),
  integrity: z.object({
    status: z.enum(INTEGRITY_STATUSES),
    flags: z.array(z.string()),
  }),
  result: resultSummarySchema.omit({ errors: true, wordsCompleted: true }).nullable(),
  passage: z.object({
    title: z.string().nullable(),
    kind: z.enum(PASSAGE_KINDS).nullable(),
    attribution: z.string().nullable(),
    characters: z.number().int(),
  }),
  /** Share of the passage typed (0–1). */
  progress: z.number().min(0).max(1).nullable(),
  /** Speed through the sitting, per second (cumulative net wpm and raw wpm in that second). */
  speed: z.array(
    z.object({ second: z.number(), wpm: z.number(), raw: z.number(), errors: z.number().int() }),
  ),
  weakestKeys: z.array(
    z.object({ key: z.string(), presses: z.number().int(), errors: z.number().int() }),
  ),
  mistakes: z.array(z.object({ expected: z.string(), typed: z.string() })),
  startedAt: isoDateTime,
  completedAt: isoDateTime.nullable(),
});
export type ExamReport = z.infer<typeof examReportSchema>;
