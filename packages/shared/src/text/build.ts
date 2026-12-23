import { CODE_SNIPPETS, ENGLISH_PARAGRAPHS } from "../content/passages.js";
import {
  ENGLISH_ALTERNATING_EXTRA,
  ENGLISH_DIFFICULT,
  ENGLISH_LONG,
} from "../content/english-extra.js";
import { URDU_PARAGRAPHS } from "../content/urdu.js";
import { ENGLISH_200, WORD_LISTS } from "../content/words.js";
import { LANGUAGES, type LanguageCode } from "../constants/typing.js";
import type { EngineConfig } from "../engine/types.js";
import { createSeededRandom } from "../random.js";
import { alternatesHands } from "./hands.js";
import { applyModifiers } from "./modifiers.js";
import { normalizeSetup, type TestSetup } from "./setup.js";

type Random = () => number;

/** How the interface must present a test; scoring rules live in `engine`. */
export interface TestDisplay {
  /** Words are typed backwards: show them forwards, map character states in reverse. */
  reverse: boolean;
  /** Hide correctness feedback while typing. */
  blind: boolean;
  /** Show the text for `memoryPreviewMs`, then hide what has not been typed yet. */
  memory: boolean;
  memoryPreviewMs: number;
  /** "code": keep line breaks and indentation; "numpad": numbers one per row, keypad board. */
  layout: "text" | "code" | "numpad";
  direction: "ltr" | "rtl";
  /** The text's language (for fonts and screen readers); null for custom texts. */
  lang: LanguageCode | null;
}

export interface BuiltTest {
  setup: TestSetup;
  engine: EngineConfig;
  /** Time mode: the next batch of text, continuing the same seeded sequence. */
  moreText?: () => string;
  display: TestDisplay;
}

const INITIAL_TIME_WORDS = 80;
const BATCH_WORDS = 40;
const SAMPLE_CUSTOM_TEXT = "Paste or type your own text here, in any language.";

const unique = <T>(items: readonly T[]): T[] => [...new Set(items)];

/** Every alternating-hand word available (computed once). */
export const ALTERNATING_WORDS: readonly string[] = unique(
  [...ENGLISH_200, ...ENGLISH_DIFFICULT, ...ENGLISH_LONG, ...ENGLISH_ALTERNATING_EXTRA].filter(
    alternatesHands,
  ),
);

/** Share of difficult words mixed into the common pool, by difficulty. */
const DIFFICULT_SHARE = { easy: 0, medium: 0.25, hard: 0.6 } as const;

function pickFrom(pool: readonly string[], random: Random, previous: string | undefined): string {
  let word = pool[Math.floor(random() * pool.length)] ?? "";
  if (word === previous && pool.length > 1)
    word = pool[(pool.indexOf(word) + 1) % pool.length] ?? word;
  return word;
}

/** A generator of words for time/word tests, continuing one seeded stream. */
function wordStream(setup: TestSetup, random: Random): (count: number) => string[] {
  let previous: string | undefined;
  const next = (): string => {
    let pool: readonly string[];
    if (setup.wordSet === "long") pool = ENGLISH_LONG;
    else if (setup.wordSet === "alternating") pool = ALTERNATING_WORDS;
    else if (setup.language === "en" && random() < DIFFICULT_SHARE[setup.difficulty])
      pool = ENGLISH_DIFFICULT;
    else pool = WORD_LISTS[setup.language];
    previous = pickFrom(pool, random, previous);
    return previous;
  };
  return (count) => applyModifiers(Array.from({ length: count }, next), setup, random);
}

/** Numeric-keypad tokens: integers, decimals and short operations, one per line. */
function numpadStream(random: Random): (count: number) => string[] {
  const number = (maxDigits: number) => {
    const digits = 1 + Math.floor(random() * maxDigits);
    return String(Math.floor(random() * 10 ** digits));
  };
  const token = (): string => {
    const roll = random();
    if (roll < 0.6) return number(5);
    if (roll < 0.85) return `${number(3)}.${String(Math.floor(random() * 100)).padStart(2, "0")}`;
    const operator = "+-*/"[Math.floor(random() * 4)] ?? "+";
    return `${number(3)}${operator}${number(2)}`;
  };
  return (count) => Array.from({ length: count }, token);
}

/** Hand-written paragraphs; other languages build theirs from common words. */
const PARAGRAPHS: Partial<Record<LanguageCode, readonly string[]>> = {
  en: ENGLISH_PARAGRAPHS,
  ur: URDU_PARAGRAPHS,
};

/** Paragraph sizes in words when built from common words, by length setting. */
const BUILT_PARAGRAPH_WORDS = { short: 30, medium: 50, long: 110 } as const;

function paragraphText(setup: TestSetup, random: Random): string {
  const pool = PARAGRAPHS[setup.language];
  if (!pool) {
    // Sentences of common words, punctuated and capitalised as the language writes them.
    const words = WORD_LISTS[setup.language];
    let previous: string | undefined;
    const picked = Array.from({ length: BUILT_PARAGRAPH_WORDS[setup.paragraphLength] }, () => {
      previous = pickFrom(words, random, previous);
      return previous;
    });
    return applyModifiers(
      picked,
      { punctuation: true, capitalization: false, numbers: false, language: setup.language },
      random,
    ).join(" ");
  }
  const sorted = [...pool].sort((a, b) => a.length - b.length);
  const half = Math.ceil(sorted.length / 2);
  const choose = (items: readonly string[]) => items[Math.floor(random() * items.length)] ?? "";
  switch (setup.paragraphLength) {
    case "short":
      return choose(sorted.slice(0, half));
    case "medium":
      return choose(sorted);
    case "long": {
      const first = Math.floor(random() * sorted.length);
      return [0, 1, 2].map((offset) => sorted[(first + offset) % sorted.length]).join(" ");
    }
  }
}

/** Right-to-left when the first strongly directional character is Arabic or Hebrew script. */
export function textDirection(text: string): "ltr" | "rtl" {
  const strong =
    /[\p{Script=Arabic}\p{Script=Hebrew}]|[A-Za-z\p{Script=Latin}\p{Script=Devanagari}\p{Script=Han}]/u.exec(
      text,
    );
  return strong && /[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(strong[0]) ? "rtl" : "ltr";
}

/** Small letters, by the language's own rules (Turkish I → ı). */
const lowercased = (text: string, language: LanguageCode) =>
  // Elsewhere İ would become an i with a loose dot after it, which no keyboard types.
  text.replaceAll("İ", "i").toLocaleLowerCase(language);

const wordCountOf = (text: string) => text.trim().split(/\s+/).length;

/**
 * Turns a test setup into everything needed to run it: the engine configuration (where all
 * scoring rules, including the no-backspace rule, are enforced) and display options.
 * Deterministic: the same setup and seed always produce the same text.
 */
export function buildTest(input: TestSetup, seed: number): BuiltTest {
  const setup = normalizeSetup(input);
  const random = createSeededRandom(seed);
  const numpad = setup.wordSet === "numpad" && (setup.mode === "time" || setup.mode === "words");
  const separator = numpad ? "\n" : " ";

  let text: string;
  let moreText: (() => string) | undefined;

  switch (setup.mode) {
    case "time":
    case "words": {
      const stream = numpad ? numpadStream(random) : wordStream(setup, random);
      text = stream(setup.mode === "time" ? INITIAL_TIME_WORDS : setup.wordCount).join(separator);
      if (setup.mode === "time") moreText = () => separator + stream(BATCH_WORDS).join(separator);
      break;
    }
    case "paragraph":
      text = paragraphText(setup, random);
      break;
    case "code": {
      const snippets = CODE_SNIPPETS[setup.codeLanguage];
      text = snippets[Math.floor(random() * snippets.length)] ?? "";
      break;
    }
    case "custom":
      text = setup.customText.trim() || SAMPLE_CUSTOM_TEXT;
      break;
  }

  if (setup.lowercase) {
    text = lowercased(text, setup.language);
    const more = moreText;
    if (more) moreText = () => lowercased(more(), setup.language);
  }

  const limited = setup.mode === "custom" && setup.timeLimitSeconds > 0;
  const engine: EngineConfig = {
    text,
    mode: setup.mode === "time" || limited ? "time" : "words",
    ...(setup.mode === "time" && { durationMs: setup.seconds * 1000 }),
    ...(limited && { durationMs: setup.timeLimitSeconds * 1000 }),
    stopOnError: setup.stopOnError,
    correctWords: setup.correctWords,
    // The no-backspace challenge is a scoring rule, so the engine enforces it.
    allowBackspace: setup.challenge !== "no-backspace",
    reverseWords: setup.challenge === "reverse",
  };

  const memory = setup.challenge === "memory";
  return {
    setup,
    engine,
    ...(moreText && { moreText }),
    display: {
      reverse: setup.challenge === "reverse",
      blind: setup.challenge === "blind",
      memory,
      // 2 s plus 0.3 s per word, between 4 and 20 seconds.
      memoryPreviewMs: memory
        ? Math.min(20_000, Math.max(4000, 2000 + 300 * wordCountOf(text)))
        : 0,
      // Multi-line custom texts (code, transcripts, forms) keep their line breaks.
      layout:
        setup.mode === "code" || (setup.mode === "custom" && text.includes("\n"))
          ? "code"
          : numpad
            ? "numpad"
            : "text",
      direction:
        setup.mode === "custom" ? textDirection(text) : LANGUAGES[setup.language].direction,
      lang: setup.mode === "custom" || setup.mode === "code" ? null : setup.language,
    },
  };
}
