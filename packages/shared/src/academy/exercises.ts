import { z } from "zod";

import type { LanguageCode } from "../constants/typing.js";
import { ENGLISH_DIFFICULT, ENGLISH_LONG } from "../content/english-extra.js";
import { WORD_LISTS } from "../content/words.js";
import { graphemes } from "../engine/graphemes.js";
import { createSeededRandom } from "../random.js";
import { courseStageText } from "./course-text.js";
import { applyModifiers } from "../text/modifiers.js";
import {
  CUSTOM_TEXT_MAX,
  DEFAULT_TEST_SETUP,
  normalizeSetup,
  testSetupSchema,
  type TestSetup,
} from "../text/setup.js";

/**
 * Lesson exercises are stored as data (`practice_exercises.config`) and validated here.
 * The server turns a config, the content it references and a seed into a test setup,
 * so the same exercise always produces the same text for the same seed.
 */

const common = {
  /** Wrong keys don't advance: fix each mistake to continue. */
  stopOnError: z.boolean().default(false),
  /** Corrections are impossible (no Backspace). */
  noBackspace: z.boolean().default(false),
  /** 0 for none. */
  timeLimitSeconds: z.number().int().min(0).max(3600).default(0),
  /** Override the lesson's targets for this exercise. */
  targetWpm: z.number().min(0).max(300).nullable().optional(),
  targetAccuracy: z.number().min(0).max(100).nullable().optional(),
};

export const lessonExerciseConfigSchema = z.discriminatedUnion("source", [
  /** Words and letter groups made only of the given keys (row drills). */
  z.object({
    source: z.literal("keys"),
    keys: z.string().min(1).max(80),
    wordCount: z.number().int().min(5).max(300).default(30),
    ...common,
  }),
  /** Words from a word set (by slug), with optional punctuation, numbers and capitals. */
  z.object({
    source: z.literal("words"),
    wordSet: z.string().min(1).max(100).optional(),
    wordCount: z.number().int().min(5).max(500).default(40),
    punctuation: z.boolean().default(false),
    numbers: z.boolean().default(false),
    capitalization: z.boolean().default(false),
    ...common,
  }),
  /** The exercise's passage (code, transcription, data entry, long-form text). */
  z.object({ source: z.literal("passage"), ...common }),
  /** A fixed text, e.g. "fff jjj fjf jfj". */
  z.object({ source: z.literal("text"), text: z.string().min(1).max(CUSTOM_TEXT_MAX), ...common }),
  /** A practice stage of the touch-typing course (`course.ts`), generated from the seed. */
  z.object({
    source: z.literal("course"),
    lesson: z.string().min(1).max(100),
    stage: z.number().int().min(0).max(20),
    ...common,
  }),
  /** A built-in generator configured like the typing test (numeric keypad, code snippets). */
  z.object({
    source: z.literal("setup"),
    setup: testSetupSchema.partial().omit({ customText: true }),
    ...common,
  }),
]);
export type LessonExerciseConfig = z.infer<typeof lessonExerciseConfigSchema>;
export type ExerciseSource = LessonExerciseConfig["source"];

export interface ExerciseContent {
  language: LanguageCode;
  /** The referenced word set's words (source "words"). */
  words?: readonly string[];
  /** The exercise's passage (source "passage"). */
  passage?: string;
}

type Random = () => number;

const pick = <T>(items: readonly T[], random: Random): T => {
  const item = items[Math.floor(random() * items.length)];
  if (item === undefined) throw new RangeError("Cannot pick from an empty list");
  return item;
};

/** Every dictionary word that can be typed with only `allowed` keys. */
function wordsFromKeys(allowed: ReadonlySet<string>, language: LanguageCode): string[] {
  const dictionary =
    language === "en"
      ? [...new Set([...WORD_LISTS.en, ...ENGLISH_DIFFICULT, ...ENGLISH_LONG])]
      : [...WORD_LISTS[language]];
  return dictionary.filter((word) => graphemes(word).every((char) => allowed.has(char)));
}

/**
 * A row drill: real words made of the allowed keys where there are enough of them, and
 * short letter groups ("fjf", "dkd") to fill the rest, so even the home row reads as text.
 */
function keyDrill(keys: string, count: number, language: LanguageCode, random: Random): string {
  const letters = [...new Set(graphemes(keys.replace(/\s/g, "")))];
  const allowed = new Set(letters);
  const words = wordsFromKeys(allowed, language).filter((word) => word.length >= 2);
  // Even a handful of real words makes a drill read like text; letter groups fill the rest.
  const wordShare = Math.min(0.7, words.length / 10);
  const tokens: string[] = [];
  while (tokens.length < count) {
    if (words.length > 0 && random() < wordShare) {
      tokens.push(pick(words, random));
    } else {
      const length = 2 + Math.floor(random() * 3);
      tokens.push(Array.from({ length }, () => pick(letters, random)).join(""));
    }
  }
  return tokens.join(" ");
}

function truncate(text: string): string {
  const trimmed = text.trim();
  if (trimmed.length <= CUSTOM_TEXT_MAX) return trimmed;
  return trimmed.slice(0, trimmed.lastIndexOf(" ", CUSTOM_TEXT_MAX));
}

/** The test setup for an exercise. Throws if referenced content is missing. */
export function buildExerciseSetup(
  config: LessonExerciseConfig,
  content: ExerciseContent,
  seed: number,
): TestSetup {
  const challenge = config.noBackspace ? "no-backspace" : "standard";

  if (config.source === "setup") {
    return normalizeSetup(
      testSetupSchema.parse({
        ...DEFAULT_TEST_SETUP,
        ...config.setup,
        language: config.setup.language ?? content.language,
        stopOnError: config.stopOnError,
        challenge: config.noBackspace ? "no-backspace" : (config.setup.challenge ?? "standard"),
      }),
    );
  }

  const random = createSeededRandom(seed);
  let text: string;
  switch (config.source) {
    case "keys":
      text = keyDrill(config.keys, config.wordCount, content.language, random);
      break;
    case "words": {
      const pool =
        content.words && content.words.length > 0 ? content.words : WORD_LISTS[content.language];
      const words = Array.from({ length: config.wordCount }, () => pick(pool, random));
      text = applyModifiers(
        words,
        {
          punctuation: config.punctuation,
          numbers: config.numbers,
          capitalization: config.capitalization,
          language: content.language,
        },
        random,
      ).join(" ");
      break;
    }
    case "passage":
      if (!content.passage) throw new Error("This exercise has no passage");
      text = content.passage;
      break;
    case "text":
      text = config.text;
      break;
    case "course":
      text = courseStageText(config.lesson, config.stage, seed);
      break;
  }

  return testSetupSchema.parse({
    ...DEFAULT_TEST_SETUP,
    mode: "custom",
    customText: truncate(text),
    language: content.language,
    stopOnError: config.stopOnError,
    challenge,
    timeLimitSeconds: config.timeLimitSeconds,
  });
}
