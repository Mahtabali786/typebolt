import type { LanguageCode } from "../constants/typing.js";

/**
 * Text modifiers for time and word tests (rules: docs/TEST_MODES.md §3). All randomness
 * comes from the caller's seeded generator, so the same seed always yields the same text.
 */

export interface ModifierOptions {
  punctuation: boolean;
  capitalization: boolean;
  numbers: boolean;
  language: LanguageCode;
}

type Random = () => number;

const pick = <T>(items: readonly T[], random: Random): T => {
  const item = items[Math.floor(random() * items.length)];
  if (item === undefined) throw new RangeError("Cannot pick from an empty list");
  return item;
};

const PUNCTUATION = {
  en: { comma: ",", end: [".", ".", ".", "?", "!"], extra: [";", ":"] },
  ur: { comma: "،", end: ["۔", "۔", "۔", "؟", "!"], extra: ["؛"] },
} as const;

function capitalize(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

/** 1–4 digit numbers, sometimes a year. */
export function randomNumber(random: Random): string {
  if (random() < 0.1) return String(1900 + Math.floor(random() * 131));
  const digits = 1 + Math.floor(random() * 4);
  const value = Math.floor(random() * 10 ** digits);
  return String(value);
}

/**
 * Applies the enabled modifiers to a list of words:
 * - numbers: ~15% of words become numbers;
 * - punctuation: sentences of 4–12 words ending in . ? or !, commas (~12%), occasional
 *   ; or :, quotes or brackets (~4%); sentence starts are capitalised (Latin script);
 * - capitalization: ~20% of other words Capitalised and ~3% of short words in CAPITALS.
 * Scripts without letter case (Urdu) ignore capitalization.
 */
export function applyModifiers(
  words: readonly string[],
  options: ModifierOptions,
  random: Random,
): string[] {
  const hasCase = options.language === "en";
  const marks = PUNCTUATION[options.language];
  const result: string[] = [];
  let sentenceLeft = 4 + Math.floor(random() * 9);
  let sentenceStart = true;

  for (const original of words) {
    let word = options.numbers && random() < 0.15 ? randomNumber(random) : original;
    const isNumber = /^\d+$/.test(word);

    if (hasCase && !isNumber) {
      if (options.punctuation && sentenceStart) word = capitalize(word);
      else if (options.capitalization) {
        const roll = random();
        if (roll < 0.03 && word.length <= 6) word = word.toUpperCase();
        else if (roll < 0.23) word = capitalize(word);
      }
    }

    if (options.punctuation) {
      sentenceStart = false;
      sentenceLeft--;
      const roll = random();
      if (sentenceLeft <= 0) {
        word += pick(marks.end, random);
        sentenceLeft = 4 + Math.floor(random() * 9);
        sentenceStart = true;
      } else if (roll < 0.12) {
        word += marks.comma;
      } else if (roll < 0.15) {
        word += pick(marks.extra, random);
      } else if (roll < 0.17 && options.language === "en") {
        word = `"${word}"`;
      } else if (roll < 0.19 && options.language === "en") {
        word = `(${word})`;
      }
    }
    result.push(word);
  }

  // A punctuated text always ends a sentence.
  const last = result.length - 1;
  const lastWord = result[last];
  if (options.punctuation && lastWord !== undefined && !/[.?!۔؟]$/.test(lastWord)) {
    result[last] = lastWord.replace(/[,;:،؛]$/, "") + marks.end[0];
  }
  return result;
}
