import { pickSeeded, WORD_LISTS, type LanguageCode } from "@typinglab/shared";

export interface WordSource {
  /** Initial text of `count` words. */
  take: (count: number) => string;
  /** The next batch, for time mode top-ups. */
  more: () => string;
}

/** Deterministic text from the shared word list: same seed, same words (and replayable). */
export function createWordSource(language: LanguageCode, seed: number, batch = 40): WordSource {
  let round = 0;
  const next = (count: number) =>
    pickSeeded(WORD_LISTS[language], count, (seed + round++ * 7919) >>> 0).join(" ");
  return { take: next, more: () => next(batch) };
}
