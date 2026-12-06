import { randomInt } from "node:crypto";

import {
  MAX_SEED,
  pickSeeded,
  WORD_LISTS,
  type AttemptSummary,
  type AttemptsQuery,
  type WordsQuery,
  type WordsResponse,
} from "@typinglab/shared";

import { toPage } from "../../utils/http/pagination.js";
import type { Page } from "../../utils/http/response.js";
import { typingRepository, type AttemptWithSummary } from "./typing.repository.js";

export function generateWords({ language, count, seed }: WordsQuery): WordsResponse {
  const effectiveSeed = seed ?? randomInt(0, MAX_SEED + 1);
  return {
    language,
    seed: effectiveSeed,
    words: pickSeeded(WORD_LISTS[language], count, effectiveSeed),
  };
}

export async function listAttempts(
  userId: string,
  query: AttemptsQuery,
): Promise<Page<AttemptSummary>> {
  const [attempts, total] = await typingRepository.listAttempts(userId, query);
  return toPage(attempts.map(toAttemptSummary), total, query);
}

function toAttemptSummary(attempt: AttemptWithSummary): AttemptSummary {
  return {
    id: attempt.id,
    context: attempt.context,
    status: attempt.status,
    mode: attempt.test.mode,
    languageCode: attempt.test.languageCode,
    durationSeconds: attempt.test.durationSeconds,
    wordCount: attempt.test.wordCount,
    startedAt: attempt.startedAt.toISOString(),
    completedAt: attempt.completedAt?.toISOString() ?? null,
    result: attempt.result,
  };
}
