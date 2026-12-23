import { z } from "zod";

import {
  CASED_SCRIPTS,
  CUSTOM_DURATION_LIMITS_SECONDS,
  LANGUAGE_CODES,
  LANGUAGES,
} from "../constants/typing.js";
import { CODE_LANGUAGES } from "../content/passages.js";

/**
 * A typing test is described by one TestSetup. Every combination is validated here and
 * turned into an engine configuration by `buildTest` (text/build.ts). The rules for each
 * option are documented in docs/TEST_MODES.md and summarised in MODE_RULES below.
 */

export const TEST_SETUP_MODES = ["time", "words", "paragraph", "code", "custom"] as const;
export type TestSetupMode = (typeof TEST_SETUP_MODES)[number];

/** Preset durations; any other value in the allowed range is a custom duration. */
export const TIME_OPTIONS_SECONDS = [15, 30, 60, 180, 300, 600] as const;
export const WORD_COUNT_OPTIONS = [10, 25, 50, 100] as const;
export const WORD_COUNT_LIMITS = { min: 1, max: 500 } as const;

/** Word source for time and word tests. */
export const WORD_SETS = ["common", "long", "alternating", "numpad"] as const;
export type WordSet = (typeof WORD_SETS)[number];

/** Difficulty of the common-word pool. */
export const DIFFICULTY_LEVELS = ["easy", "medium", "hard"] as const;
export type DifficultyLevel = (typeof DIFFICULTY_LEVELS)[number];

export const PARAGRAPH_LENGTHS = ["short", "medium", "long"] as const;
export type ParagraphLength = (typeof PARAGRAPH_LENGTHS)[number];

export const CHALLENGES = ["standard", "no-backspace", "blind", "memory", "reverse"] as const;
export type Challenge = (typeof CHALLENGES)[number];

export const CUSTOM_TEXT_MAX = 5000;

export const testSetupSchema = z.object({
  mode: z.enum(TEST_SETUP_MODES).default("time"),
  seconds: z
    .number()
    .int()
    .min(CUSTOM_DURATION_LIMITS_SECONDS.min)
    .max(CUSTOM_DURATION_LIMITS_SECONDS.max)
    .default(60),
  wordCount: z.number().int().min(WORD_COUNT_LIMITS.min).max(WORD_COUNT_LIMITS.max).default(25),
  paragraphLength: z.enum(PARAGRAPH_LENGTHS).default("medium"),
  codeLanguage: z.enum(CODE_LANGUAGES).default("typescript"),
  customText: z.string().max(CUSTOM_TEXT_MAX).default(""),
  /**
   * Time limit for a fixed (custom) text, 0 for none: the test ends when the text is done
   * or the time is up, whichever comes first. Used by examinations.
   */
  timeLimitSeconds: z.number().int().min(0).max(CUSTOM_DURATION_LIMITS_SECONDS.max).default(0),
  wordSet: z.enum(WORD_SETS).default("common"),
  difficulty: z.enum(DIFFICULTY_LEVELS).default("easy"),
  language: z.enum(LANGUAGE_CODES).default("en"),
  punctuation: z.boolean().default(false),
  numbers: z.boolean().default(false),
  capitalization: z.boolean().default(false),
  /** The whole text in small letters; the opposite of `capitalization`. */
  lowercase: z.boolean().default(false),
  challenge: z.enum(CHALLENGES).default("standard"),
  stopOnError: z.boolean().default(false),
  /** Each word must be typed right before the next (races): see `EngineConfig.correctWords`. */
  correctWords: z.boolean().default(false),
});
export type TestSetup = z.infer<typeof testSetupSchema>;

export const DEFAULT_TEST_SETUP: TestSetup = testSetupSchema.parse({});

/** Memory tests must be short enough to memorise. */
export const MEMORY_MAX_WORDS = 50;

/** Human-readable rule for each mode, word set and challenge (also shown in the UI). */
export const MODE_RULES = {
  time: "Type as much as you can before the clock runs out. Words keep coming.",
  words: "Type a fixed number of words. The clock stops on the last word.",
  paragraph: "Type a punctuated paragraph exactly, including capitals and punctuation.",
  code: "Type the code exactly. Press Enter at the end of each line; indentation is automatic.",
  custom: "Type your own text, in any language. Paste it into the box before you start.",
  common: "Everyday words. Difficulty decides how many awkward words are mixed in.",
  long: "Long-word challenge: every word has at least 10 letters.",
  alternating:
    "Alternating hands: every letter is typed by the opposite hand to the one before (QWERTY).",
  numpad:
    "Numeric keypad: numbers, decimals and operators. Use the keypad and its Enter key; the number row is blocked.",
  standard: "Mistakes can be corrected with Backspace.",
  "no-backspace": "No Backspace: corrections are impossible, so every mistake stays in the text.",
  blind: "Blind: you see where you are, but not whether you were right until the end.",
  memory: "Memory: study the text, then type it after it disappears.",
  reverse: "Reverse: type each word backwards, starting with its last letter.",
} as const satisfies Record<TestSetupMode | WordSet | Challenge, string>;

/** Why a setup option is unavailable, or null when it is allowed. */
export function unavailableReason(
  setup: TestSetup,
  option: Challenge | WordSet | "punctuation" | "numbers" | "capitalization" | "lowercase",
): string | null {
  const generated = setup.mode === "time" || setup.mode === "words";
  switch (option) {
    case "punctuation":
    case "numbers":
      if (!generated) return "Only for time and word tests";
      if (setup.wordSet === "numpad") return "Not for the numeric keypad";
      return null;
    case "capitalization":
      if (!generated) return "Only for time and word tests";
      if (setup.wordSet === "numpad") return "Not for the numeric keypad";
      if (setup.language !== "en") return "This script has no capital letters";
      return null;
    case "lowercase":
      if (setup.mode === "code") return "Not for code, where capitals matter";
      // Your own text can be in any script, whatever language is chosen for the other tests.
      if (setup.mode === "custom") return null;
      if (generated && setup.wordSet === "numpad") return "Not for the numeric keypad";
      if (!CASED_SCRIPTS.has(LANGUAGES[setup.language].script))
        return "This script has no capital letters";
      return null;
    case "long":
    case "alternating":
      if (!generated) return "Only for time and word tests";
      if (setup.language !== "en") return "English only";
      return null;
    case "numpad":
      return generated ? null : "Only for time and word tests";
    case "common":
      return null;
    case "memory":
      if (setup.mode === "time") return "Needs a fixed text: choose words, paragraph or custom";
      if (setup.mode === "words" && setup.wordCount > MEMORY_MAX_WORDS) {
        return `At most ${String(MEMORY_MAX_WORDS)} words`;
      }
      if (setup.mode === "code") return "Not for code";
      return null;
    case "reverse":
      if (setup.mode === "code" || setup.wordSet === "numpad") return "Not for code or numbers";
      return null;
    case "no-backspace":
    case "blind":
    case "standard":
      return null;
  }
}

/** Replaces unavailable choices with defaults so any stored setup is playable. */
export function normalizeSetup(setup: TestSetup): TestSetup {
  const next = { ...setup };
  if (next.mode !== "custom") next.timeLimitSeconds = 0;
  if (unavailableReason(next, next.wordSet)) next.wordSet = "common";
  for (const flag of ["punctuation", "numbers", "capitalization", "lowercase"] as const) {
    if (next[flag] && unavailableReason(next, flag)) next[flag] = false;
  }
  if (next.lowercase) next.capitalization = false;
  if (unavailableReason(next, next.challenge)) next.challenge = "standard";
  return next;
}
