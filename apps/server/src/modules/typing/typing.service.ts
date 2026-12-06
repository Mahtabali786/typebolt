import { randomInt } from "node:crypto";

import {
  MAX_SEED,
  pickSeeded,
  WORD_LISTS,
  type WordsQuery,
  type WordsResponse,
} from "@typinglab/shared";

export function generateWords({ language, count, seed }: WordsQuery): WordsResponse {
  const effectiveSeed = seed ?? randomInt(0, MAX_SEED + 1);
  return {
    language,
    seed: effectiveSeed,
    words: pickSeeded(WORD_LISTS[language], count, effectiveSeed),
  };
}
