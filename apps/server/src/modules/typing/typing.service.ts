import { randomInt } from "node:crypto";

import { pickSeeded, WORD_LISTS, type WordsQuery, type WordsResponse } from "@typinglab/shared";

export function generateWords({ language, count, seed }: WordsQuery): WordsResponse {
  const effectiveSeed = seed ?? randomInt(0, 0xffffffff);
  return {
    language,
    seed: effectiveSeed,
    words: pickSeeded(WORD_LISTS[language], count, effectiveSeed),
  };
}
