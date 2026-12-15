import {
  COURSE_DESCRIPTION,
  COURSE_LESSONS,
  COURSE_SLUG,
  COURSE_TITLE,
  lessonFocus,
  RETIRED_COURSE_SLUGS,
  stageTargets,
  type LessonExerciseConfig,
  type StageKind,
} from "@typinglab/shared";

import type {
  CourseCategory,
  Difficulty,
  ExerciseType,
  LessonKind,
} from "../../src/generated/prisma/client.js";

/**
 * The seeded Typing Academy curriculum. Content lives here as data, is written to the
 * database by the seed and is edited afterwards through the admin content manager; the
 * web app never hardcodes lessons. Configs are validated with the shared schema on seed.
 */

/** Exercise configs before defaults are applied (the seed parses them). */
type Config = Partial<LessonExerciseConfig> & Pick<LessonExerciseConfig, "source">;

export interface SeedExercise {
  title: string;
  description?: string;
  type: ExerciseType;
  config: Config & Record<string, unknown>;
  /** Slug of a seeded passage (source "passage"). */
  passage?: string;
}

export interface SeedLesson {
  slug: string;
  unit: number;
  kind?: LessonKind;
  title: string;
  description: string;
  instructions: string;
  tips: string[];
  newKeys?: string[];
  focusKeys?: string[];
  targetWpm?: number;
  targetAccuracy: number;
  timeLimitSeconds?: number;
  exercises: SeedExercise[];
}

export interface SeedCourse {
  slug: string;
  title: string;
  description: string;
  category: CourseCategory;
  level: Difficulty;
  languageCode: string;
  lessons: SeedLesson[];
}

/** The single keys of a key string (all ASCII here). */
const keysOf = (keys: string): string[] => Array.from(keys);

export { RETIRED_COURSE_SLUGS };

// --- The touch-typing course ------------------------------------------------------------------

const EXERCISE_TYPES: Record<StageKind, ExerciseType> = {
  keys: "KEY_DRILL",
  combos: "KEY_DRILL",
  patterns: "COORDINATION",
  words: "WORDS",
  sentences: "WORDS",
  paragraph: "PASSAGE",
  text: "PASSAGE",
};

const touchTyping: SeedCourse = {
  slug: COURSE_SLUG,
  title: COURSE_TITLE,
  description: COURSE_DESCRIPTION,
  category: "TOUCH_TYPING",
  level: "BEGINNER",
  languageCode: "en",
  // The units are the six levels; the lesson's teaching lives in the shared course, which
  // the web app shows with the keyboard and hands. Each practice stage is an exercise.
  lessons: COURSE_LESSONS.map((lesson) => ({
    slug: lesson.slug,
    unit: lesson.level,
    ...(lesson.checkpoint && { kind: "CHECKPOINT" as const }),
    title: lesson.title,
    description: lesson.summary,
    instructions: lesson.intro.join("\n\n"),
    tips: [...lesson.tips],
    newKeys: Array.from(lesson.newKeys.replace(/\s/g, "")),
    focusKeys: Array.from(lessonFocus(lesson)),
    ...(lesson.targetWpm !== null && { targetWpm: lesson.targetWpm }),
    targetAccuracy: lesson.targetAccuracy,
    exercises: lesson.practice.map((stage, index) => {
      const targets = stageTargets(lesson, stage);
      return {
        title: stage.title,
        type: EXERCISE_TYPES[stage.kind],
        config: {
          source: "course" as const,
          lesson: lesson.slug,
          stage: index,
          stopOnError: stage.stopOnError ?? false,
          noBackspace: stage.noBackspace ?? false,
          timeLimitSeconds: stage.timeLimitSeconds ?? 0,
          targetWpm: targets.wpm,
          targetAccuracy: targets.accuracy,
        },
      };
    }),
  })),
};

// --- Specialised training ----------------------------------------------------------------------

const code: SeedCourse = {
  slug: "programming-code",
  title: "Programming code typing",
  description: "Brackets, operators and indentation in TypeScript, Python and Go.",
  category: "CODE",
  level: "INTERMEDIATE",
  languageCode: "en",
  lessons: [
    {
      slug: "symbols",
      unit: 1,
      title: "Brackets and symbols",
      description: "The characters programmers type all day.",
      instructions: `Code is full of symbols that ordinary text rarely uses: brackets, braces, operators and underscores. Most of them are on the right side of the keyboard and need Shift.

Line breaks matter in code. Press Enter at the end of a line; the indentation of the next line is typed for you.`,
      tips: ["( and ) are Shift with 9 and 0.", "{ and } are Shift with [ and ]."],
      targetWpm: 20,
      targetAccuracy: 92,
      exercises: [
        {
          title: "Symbol drill",
          type: "CODE",
          config: {
            source: "text",
            text: "() [] {} <> => != === && || += -= *= /= ${} a_b c->d x::y #! @x %d &ref *ptr ~/ ?. ?? ... ;",
          },
        },
      ],
    },
    {
      slug: "typescript",
      unit: 1,
      title: "TypeScript",
      description: "Functions, types and arrow functions.",
      instructions: "Type each snippet exactly, including braces and semicolons.",
      tips: ["Read a whole line before typing it."],
      targetWpm: 25,
      targetAccuracy: 93,
      exercises: [
        {
          title: "Generic helper",
          type: "CODE",
          config: { source: "passage" },
          passage: "code-typescript-2",
        },
        {
          title: "Arrow function",
          type: "CODE",
          config: { source: "passage" },
          passage: "code-typescript-3",
        },
      ],
    },
    {
      slug: "python",
      unit: 2,
      title: "Python",
      description: "Indentation-sensitive code.",
      instructions:
        "Python uses indentation instead of braces. The indentation is typed for you after each line break.",
      tips: ["Colons end every block header."],
      targetWpm: 25,
      targetAccuracy: 93,
      exercises: [
        {
          title: "Python snippet",
          type: "CODE",
          config: { source: "passage" },
          passage: "code-python-1",
        },
        {
          title: "Another snippet",
          type: "CODE",
          config: { source: "passage" },
          passage: "code-python-2",
        },
      ],
    },
    {
      slug: "go",
      unit: 2,
      title: "Go",
      description: "Short declarations and error handling.",
      instructions: "Go code uses := for short declarations and checks errors explicitly.",
      tips: ["Watch for := versus =."],
      targetWpm: 25,
      targetAccuracy: 93,
      exercises: [
        { title: "Go snippet", type: "CODE", config: { source: "passage" }, passage: "code-go-1" },
      ],
    },
  ],
};

const dataEntry: SeedCourse = {
  slug: "data-entry",
  title: "Data-entry typing",
  description: "Records, invoices and logs: numbers, codes and separators typed precisely.",
  category: "DATA_ENTRY",
  level: "INTERMEDIATE",
  languageCode: "en",
  lessons: [
    {
      slug: "codes-and-ids",
      unit: 1,
      title: "Codes and identifiers",
      description: "Mixed letters, digits and dashes.",
      instructions: `Data entry is about precision. A single wrong digit in an account number costs far more than a slow keystroke.

Identifiers mix capitals, digits and separators. Type them character by character and check as you go.`,
      tips: [
        "Accuracy targets are higher here than anywhere else.",
        "Group long numbers in your head: 0113 496 0721.",
      ],
      targetAccuracy: 97,
      exercises: [
        {
          title: "Reference codes",
          type: "NUMBERS",
          config: {
            source: "text",
            text: "AB-1043 CX-2291 PO-55031 INV-2026-0418 SKU-88-1192 ZIP-90210 REF/774/B ID-000-2412 ACC-0091-77",
            stopOnError: true,
          },
        },
      ],
    },
    {
      slug: "customer-records",
      unit: 1,
      title: "Customer records",
      description: "Names, addresses and phone numbers, one record per line.",
      instructions: "Each line is one record. Press Enter at the end of every line.",
      tips: ["Commas separate fields: never skip one."],
      targetWpm: 20,
      targetAccuracy: 96,
      exercises: [
        {
          title: "Records",
          type: "PASSAGE",
          config: { source: "passage" },
          passage: "data-customer-records",
        },
      ],
    },
    {
      slug: "invoices-and-logs",
      unit: 2,
      title: "Invoices and logs",
      description: "Amounts, dates, quantities and units.",
      instructions: "Copy the lines exactly, including decimal points, separators and units.",
      tips: ["Decimal amounts are easy to mistype: slow down on them."],
      targetWpm: 22,
      targetAccuracy: 96,
      exercises: [
        {
          title: "Invoice lines",
          type: "PASSAGE",
          config: { source: "passage" },
          passage: "data-invoice-lines",
        },
        {
          title: "Shipment log",
          type: "PASSAGE",
          config: { source: "passage" },
          passage: "data-shipment-log",
        },
      ],
    },
  ],
};

const numpad: SeedCourse = {
  slug: "numeric-keypad",
  title: "Numeric keypad training",
  description: "Ten-key typing for figures, prices and calculations.",
  category: "NUMPAD",
  level: "BEGINNER",
  languageCode: "en",
  lessons: [
    {
      slug: "keypad-home",
      unit: 1,
      title: "Keypad home row",
      description: "4 5 6 with the index, middle and ring fingers.",
      instructions: `On the numeric keypad your right hand rests on 4, 5 and 6, with the middle finger on 5 (it has a bump). The index finger types 1, 4 and 7; the middle finger 2, 5, 8 and /; the ring finger 3, 6, 9 and *. The thumb types 0 and the little finger types Enter, + and -.

Each number ends with Enter, just like adding up figures on a calculator.`,
      tips: ["Turn Num Lock on.", "Keep your thumb over 0."],
      newKeys: keysOf("0123456789"),
      targetWpm: 15,
      targetAccuracy: 95,
      exercises: [
        {
          title: "Numbers",
          type: "NUMPAD",
          config: { source: "setup", setup: { mode: "words", wordSet: "numpad", wordCount: 20 } },
        },
      ],
    },
    {
      slug: "keypad-figures",
      unit: 1,
      title: "Decimals and operations",
      description: "Prices, decimals and simple sums.",
      instructions:
        "Decimals use the keypad's full stop, typed by the ring finger. Operations use + - * and /.",
      tips: ["Read the whole figure before typing it."],
      targetWpm: 18,
      targetAccuracy: 95,
      exercises: [
        {
          title: "Figures",
          type: "NUMPAD",
          config: { source: "setup", setup: { mode: "words", wordSet: "numpad", wordCount: 40 } },
        },
      ],
    },
    {
      slug: "keypad-speed",
      unit: 2,
      kind: "CHECKPOINT",
      title: "Keypad speed run",
      description: "One minute of figures.",
      instructions: "Type as many figures as you can in one minute, accurately.",
      tips: ["Steady rhythm beats bursts."],
      targetWpm: 20,
      targetAccuracy: 95,
      exercises: [
        {
          title: "One minute",
          type: "NUMPAD",
          config: { source: "setup", setup: { mode: "time", wordSet: "numpad", seconds: 60 } },
        },
      ],
    },
  ],
};

const longForm: SeedCourse = {
  slug: "long-form",
  title: "Long-form typing",
  description: "Sustained typing of essays and stories, building stamina for long documents.",
  category: "LONG_FORM",
  level: "ADVANCED",
  languageCode: "en",
  lessons: [
    {
      slug: "the-workshop",
      unit: 1,
      title: "The workshop",
      description: "A four-paragraph story.",
      instructions:
        "Long texts reward an even pace. Find a speed you can keep for several minutes and hold it.",
      tips: [
        "Sit back, relax your shoulders and breathe evenly.",
        "Paragraph breaks are typed with Enter.",
      ],
      targetWpm: 35,
      targetAccuracy: 94,
      exercises: [
        {
          title: "Story",
          type: "STAMINA",
          config: { source: "passage" },
          passage: "long-the-workshop",
        },
      ],
    },
    {
      slug: "the-night-train",
      unit: 1,
      title: "The night train",
      description: "A longer piece with dialogue-free description.",
      instructions: "Keep going through mistakes; consistency over the whole text is the goal.",
      tips: ["Watch your accuracy in the last paragraph, when tiredness sets in."],
      targetWpm: 38,
      targetAccuracy: 94,
      exercises: [
        {
          title: "Story",
          type: "STAMINA",
          config: { source: "passage" },
          passage: "long-night-train",
        },
      ],
    },
  ],
};

const transcription: SeedCourse = {
  slug: "transcription",
  title: "Transcription practice",
  description: "Memos, minutes and interviews laid out exactly as dictated.",
  category: "TRANSCRIPTION",
  level: "INTERMEDIATE",
  languageCode: "en",
  lessons: [
    {
      slug: "memo",
      unit: 1,
      title: "Dictated memo",
      description: "Headers, times and an extension number.",
      instructions: `Transcription means reproducing a text exactly, including its layout. Each header line ends with Enter, and times such as 8:00 a.m. are typed as written.`,
      tips: ["Copy the format exactly: capitals, colons and line breaks."],
      targetWpm: 25,
      targetAccuracy: 95,
      exercises: [
        {
          title: "Memo",
          type: "PASSAGE",
          config: { source: "passage" },
          passage: "transcription-office-memo",
        },
      ],
    },
    {
      slug: "minutes",
      unit: 1,
      title: "Meeting minutes",
      description: "Numbered items, initials and dates.",
      instructions:
        "Minutes are numbered. Keep the numbering, the initials and the punctuation exactly as shown.",
      tips: ["Initials are capital letters followed by a full stop."],
      targetWpm: 28,
      targetAccuracy: 95,
      exercises: [
        {
          title: "Minutes",
          type: "PASSAGE",
          config: { source: "passage" },
          passage: "transcription-meeting-minutes",
        },
      ],
    },
    {
      slug: "interview",
      unit: 2,
      title: "Interview transcript",
      description: "Speaker labels and spoken language.",
      instructions: "Each turn starts with the speaker's label in capitals and a colon.",
      tips: ["Spoken language has short sentences and contractions: watch the apostrophes."],
      targetWpm: 30,
      targetAccuracy: 95,
      exercises: [
        {
          title: "Interview",
          type: "PASSAGE",
          config: { source: "passage" },
          passage: "transcription-interview",
        },
      ],
    },
  ],
};

const urdu: SeedCourse = {
  slug: "urdu-typing",
  title: "Multilingual: Urdu typing (اردو)",
  description:
    "Right-to-left typing with the Urdu phonetic keyboard: common letters, words and paragraphs.",
  category: "MULTILINGUAL",
  level: "BEGINNER",
  languageCode: "ur",
  lessons: [
    {
      slug: "urdu-letters",
      unit: 1,
      title: "Common letters",
      description: "The most frequent Urdu letters.",
      instructions: `Urdu is typed right to left. Switch your operating system's keyboard to Urdu before you start; the text and cursor move from right to left.

This lesson drills the letters that appear most often in everyday Urdu.`,
      tips: [
        "Add the Urdu (phonetic) keyboard in your system settings.",
        "Letters join automatically as you type.",
      ],
      targetAccuracy: 90,
      exercises: [
        {
          title: "Letter groups",
          type: "KEY_DRILL",
          config: { source: "keys", keys: "اکیہمنرلتبس", wordCount: 30 },
        },
      ],
    },
    {
      slug: "urdu-words",
      unit: 1,
      title: "Common words",
      description: "Everyday Urdu words.",
      instructions: "Type common Urdu words, separated by spaces.",
      tips: ["Watch for letters that look alike, such as ب and پ."],
      targetWpm: 12,
      targetAccuracy: 92,
      exercises: [
        {
          title: "Words",
          type: "WORDS",
          config: { source: "words", wordSet: "urdu-common", wordCount: 30 },
        },
      ],
    },
    {
      slug: "urdu-paragraph",
      unit: 2,
      title: "Paragraph",
      description: "A short Urdu paragraph with punctuation.",
      instructions: "Urdu punctuation includes the full stop ۔ and the comma ،.",
      tips: ["Read the sentence before typing it."],
      targetWpm: 15,
      targetAccuracy: 92,
      exercises: [
        {
          title: "Paragraph",
          type: "PASSAGE",
          config: { source: "passage" },
          passage: "ur-paragraph-1",
        },
      ],
    },
  ],
};

export const SEED_COURSES: readonly SeedCourse[] = [
  touchTyping,
  code,
  dataEntry,
  numpad,
  longForm,
  transcription,
  urdu,
];
