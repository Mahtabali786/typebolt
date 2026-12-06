import { z } from "zod";

import { LANGUAGE_CODES, MAX_SEED } from "../constants/typing.js";

export const languageCodeSchema = z.enum(LANGUAGE_CODES);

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
