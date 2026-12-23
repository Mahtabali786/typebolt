import type { ExerciseType } from "../constants/enums.js";

/** Personalised practice modes. Each one is a drill generator (practice/drills.ts). */
export const PRACTICE_MODES = [
  "single-key",
  "key-combinations",
  "weak-keys",
  "sentences",
  "mixed-keys",
  "difficult-words",
  "punctuation",
  "numbers",
  "capitalization",
  "speed",
  "accuracy",
  "finger-coordination",
  "stamina",
  "daily",
] as const;
export type PracticeMode = (typeof PRACTICE_MODES)[number];

/** Drills made of repeated keys rather than words: their speed says nothing about typing. */
export const REPEATED_KEY_MODES: readonly PracticeMode[] = ["single-key", "key-combinations"];

/** Drill difficulty: 1 (gentle) to 5 (demanding). Adjusted from recent verdicts. */
export const PRACTICE_LEVELS = { min: 1, max: 5 } as const;

export interface PracticeModeInfo {
  title: string;
  description: string;
  /** Stored exercise type (the built-in exercise row for this mode). */
  exerciseType: ExerciseType;
}

export const PRACTICE_MODE_INFO: Record<PracticeMode, PracticeModeInfo> = {
  "single-key": {
    title: "Single key",
    description: "One key at a time, repeated and mixed with its neighbours.",
    exerciseType: "KEY_DRILL",
  },
  "key-combinations": {
    title: "Key combinations",
    description: "Your weak keys with the letters they most often sit next to.",
    exerciseType: "COORDINATION",
  },
  sentences: {
    title: "Sentences",
    description: "Whole sentences that use your weak keys naturally.",
    exerciseType: "PASSAGE",
  },
  "mixed-keys": {
    title: "Mixed keys",
    description: "Words that join several weak keys, for an even flow between them.",
    exerciseType: "WEAK_KEYS",
  },
  "weak-keys": {
    title: "Weak keys",
    description: "Words packed with the keys you miss or reach for slowest.",
    exerciseType: "WEAK_KEYS",
  },
  "difficult-words": {
    title: "Difficult words",
    description:
      "The words you get wrong most often, mixed with words that share their tricky parts.",
    exerciseType: "MISTAKE_PATTERNS",
  },
  punctuation: {
    title: "Punctuation",
    description: "Sentences with commas, full stops, quotes and brackets.",
    exerciseType: "PUNCTUATION",
  },
  numbers: {
    title: "Numbers",
    description: "Numbers, prices and dates mixed into text, on the number row.",
    exerciseType: "NUMBERS",
  },
  capitalization: {
    title: "Capitalisation",
    description: "Capital letters and Shift timing.",
    exerciseType: "CAPITALIZATION",
  },
  speed: {
    title: "Speed",
    description: "Short, familiar words with a target just above your usual pace.",
    exerciseType: "SPEED",
  },
  accuracy: {
    title: "Accuracy",
    description: "Slow down and get every key right. Higher levels stop on each mistake.",
    exerciseType: "ACCURACY",
  },
  "finger-coordination": {
    title: "Finger coordination",
    description: "Letter pairs you stumble on, and words that alternate between hands.",
    exerciseType: "COORDINATION",
  },
  stamina: {
    title: "Stamina",
    description: "A long text to hold a steady pace from start to finish.",
    exerciseType: "STAMINA",
  },
  daily: {
    title: "Daily exercise",
    description: "Today's drill, chosen from your current weaknesses.",
    exerciseType: "DAILY",
  },
};

/** Slug of the built-in exercise row behind a practice mode in a language. */
export function practiceExerciseSlug(mode: PracticeMode, language: string): string {
  return `practice-${mode}-${language}`;
}

/** The practice mode of a built-in exercise slug, or null for any other exercise. */
export function practiceModeFromSlug(slug: string | null): PracticeMode | null {
  const match = slug ? /^practice-(.+)-[a-z]{2}$/.exec(slug) : null;
  const mode = match?.[1];
  return mode && (PRACTICE_MODES as readonly string[]).includes(mode)
    ? (mode as PracticeMode)
    : null;
}
