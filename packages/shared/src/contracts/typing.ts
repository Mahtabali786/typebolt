import { z } from "zod";

import { ATTEMPT_CONTEXTS, ATTEMPT_STATUSES, TEST_MODES } from "../constants/enums.js";
import { LANGUAGE_CODES, MAX_SEED } from "../constants/typing.js";
import { isoDateTime } from "./api.js";
import {
  csvEnum,
  dateRangeQueryShape,
  paginationQueryShape,
  refineDateRange,
  sortQuery,
} from "./query.js";

export const languageCodeSchema = z.enum(LANGUAGE_CODES);

// --- GET /typing/words ---------------------------------------------------------------

export const wordsQuerySchema = z.object({
  language: languageCodeSchema.default("en"),
  count: z.coerce.number().int().min(1).max(500).default(50),
  /** Same seed + language + count always yields the same words. 31-bit: stored in a Postgres INT. */
  seed: z.coerce.number().int().nonnegative().max(MAX_SEED).optional(),
});
export type WordsQuery = z.infer<typeof wordsQuerySchema>;
/** What a client sends; omitted fields fall back to the schema defaults. */
export type WordsQueryInput = Partial<WordsQuery>;

export const wordsResponseSchema = z.object({
  language: languageCodeSchema,
  seed: z.number().int().nonnegative(),
  words: z.array(z.string().min(1)),
});
export type WordsResponse = z.infer<typeof wordsResponseSchema>;

// --- GET /typing/attempts ------------------------------------------------------------

export const ATTEMPT_SORT_FIELDS = ["startedAt", "wpm", "accuracy"] as const;

export const attemptsQuerySchema = z
  .object({
    ...paginationQueryShape,
    ...dateRangeQueryShape,
    sort: sortQuery(ATTEMPT_SORT_FIELDS, "-startedAt"),
    mode: csvEnum(TEST_MODES).optional(),
    context: csvEnum(ATTEMPT_CONTEXTS).optional(),
    status: csvEnum(ATTEMPT_STATUSES).optional(),
  })
  .superRefine(refineDateRange);
export type AttemptsQuery = z.infer<typeof attemptsQuerySchema>;

export const attemptSummarySchema = z.object({
  id: z.uuid(),
  context: z.enum(ATTEMPT_CONTEXTS),
  status: z.enum(ATTEMPT_STATUSES),
  mode: z.enum(TEST_MODES),
  languageCode: z.string(),
  durationSeconds: z.number().int().nullable(),
  wordCount: z.number().int().nullable(),
  startedAt: isoDateTime,
  completedAt: isoDateTime.nullable(),
  result: z
    .object({
      wpm: z.number(),
      rawWpm: z.number(),
      accuracy: z.number(),
      consistency: z.number(),
    })
    .nullable(),
});
export type AttemptSummary = z.infer<typeof attemptSummarySchema>;
