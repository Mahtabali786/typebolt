import type { LessonExerciseConfig } from "@typinglab/shared";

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

const HOME = "asdfghjkl;";
/** The single keys of a key string (all ASCII here). */
const keysOf = (keys: string): string[] => Array.from(keys);

// --- Levels ----------------------------------------------------------------------------------

const beginner: SeedCourse = {
  slug: "touch-typing-beginner",
  title: "Touch typing: Beginner",
  description:
    "Learn where your fingers live. Finger placement, then the home, upper and lower rows, one small step at a time.",
  category: "TOUCH_TYPING",
  level: "BEGINNER",
  languageCode: "en",
  lessons: [
    {
      slug: "finger-placement",
      unit: 1,
      title: "Correct finger placement",
      description: "The home position and the two bumps that find it without looking.",
      instructions: `Rest your left index finger on F and your right index finger on J. Both keys have a small bump you can feel, so you can always find home without looking down.

The other fingers fall into place beside them: A S D under the left hand, K L ; under the right. Both thumbs rest lightly on the space bar.

Every key belongs to one finger. After each key press, the finger returns to its home key. Keep your wrists straight and floating, and your eyes on the screen.`,
      tips: [
        "Feel for the bumps on F and J before every exercise.",
        "Press keys lightly; a quick tap is faster than a push.",
        "Accuracy first: speed follows by itself.",
      ],
      newKeys: ["f", "j", " "],
      focusKeys: ["f", "j"],
      targetAccuracy: 90,
      exercises: [
        {
          title: "Index fingers",
          type: "KEY_DRILL",
          config: {
            source: "text",
            text: "fff jjj fff jjj fj fj jf jf ffj jjf fjf jfj fj jf fff jjj",
          },
        },
        {
          title: "Middle fingers join",
          type: "KEY_DRILL",
          config: { source: "keys", keys: "fjdk", wordCount: 25 },
        },
        {
          title: "Full home position",
          type: "KEY_DRILL",
          config: { source: "keys", keys: "asdfjkl;", wordCount: 30 },
        },
      ],
    },
    {
      slug: "home-row",
      unit: 1,
      title: "Home-row practice",
      description: "Real words using only the middle row of the keyboard.",
      instructions: `The home row is where every movement starts and ends. In this lesson G and H join: reach for them with your index fingers and come straight back.

Many real words use only home-row keys, such as "add", "flask", "glass" and "salad". Type them steadily without pausing between letters.`,
      tips: [
        "G is the left index finger's reach to the right; H is the right index finger's reach to the left.",
        "Keep the other fingers resting on their keys while one finger reaches.",
      ],
      newKeys: ["g", "h"],
      focusKeys: keysOf(HOME),
      targetWpm: 12,
      targetAccuracy: 92,
      exercises: [
        {
          title: "Home-row letters",
          type: "KEY_DRILL",
          config: { source: "keys", keys: HOME, wordCount: 30 },
        },
        {
          title: "Home-row words",
          type: "WORDS",
          config: {
            source: "text",
            text: "a sad lad had a salad; all fall; ask dad; a glass flask; half a jag; dash as gall falls; add a hall; shall a lass ask",
          },
        },
        {
          title: "Home-row mix",
          type: "KEY_DRILL",
          config: { source: "keys", keys: HOME, wordCount: 45 },
        },
      ],
    },
    {
      slug: "upper-row",
      unit: 2,
      title: "Upper-row practice",
      description: "Reach up to Q W E R T Y U I O P and return home.",
      instructions: `Each finger reaches up and slightly left to the key above its home key: A to Q, S to W, D to E, F to R and T, J to U and Y, K to I, L to O and ; to P.

Move only the finger that types. The rest of your hand stays anchored on the home row, ready for the next key.`,
      tips: [
        "E and I are the most common upper-row letters: practise them most.",
        "Return to home after every reach, even when the next key is also on the upper row.",
      ],
      newKeys: keysOf("qwertyuiop"),
      focusKeys: keysOf("qwertyuiop"),
      targetWpm: 15,
      targetAccuracy: 92,
      exercises: [
        {
          title: "Upper-row reaches",
          type: "KEY_DRILL",
          config: { source: "keys", keys: "qwertyuiop", wordCount: 30 },
        },
        {
          title: "Upper and home rows",
          type: "KEY_DRILL",
          config: { source: "keys", keys: `qwertyuiop${HOME}`, wordCount: 40 },
        },
      ],
    },
    {
      slug: "lower-row",
      unit: 2,
      title: "Lower-row practice",
      description: "Reach down to Z X C V B N M and the comma and full stop.",
      instructions: `The bottom row is reached by curling each finger down and slightly right: A to Z, S to X, D to C, F to V and B, J to N and M, K to the comma and L to the full stop.

These reaches feel awkward at first. Keep your wrists still and let the fingers do the work.`,
      tips: [
        "B is typed with the left index finger, not the right.",
        "Slow down on the lower row until the reaches feel natural.",
      ],
      newKeys: keysOf("zxcvbnm,."),
      focusKeys: keysOf("zxcvbnm"),
      targetWpm: 15,
      targetAccuracy: 92,
      exercises: [
        {
          title: "Lower-row reaches",
          type: "KEY_DRILL",
          config: { source: "keys", keys: "zxcvbnm", wordCount: 25 },
        },
        {
          title: "All letters",
          type: "KEY_DRILL",
          config: { source: "keys", keys: "abcdefghijklmnopqrstuvwxyz", wordCount: 40 },
        },
      ],
    },
    {
      slug: "beginner-checkpoint",
      unit: 3,
      kind: "CHECKPOINT",
      title: "Checkpoint: all letters",
      description: "Common English words with every letter of the alphabet.",
      instructions: `Time to put the three rows together. Type common words calmly and accurately; the target speed is modest on purpose.`,
      tips: ["If you make a mistake, keep going: the next word is a fresh start."],
      targetWpm: 18,
      targetAccuracy: 93,
      exercises: [
        {
          title: "Common words",
          type: "WORDS",
          config: { source: "words", wordSet: "english-200", wordCount: 40 },
        },
      ],
    },
  ],
};

const intermediate: SeedCourse = {
  slug: "touch-typing-intermediate",
  title: "Touch typing: Intermediate",
  description:
    "Numbers, capitals and punctuation, then typing whole sentences without looking at the keyboard.",
  category: "PUNCTUATION_NUMBERS",
  level: "INTERMEDIATE",
  languageCode: "en",
  lessons: [
    {
      slug: "number-row",
      unit: 1,
      title: "Number-row practice",
      description: "Digits 1 to 0 from the home row.",
      instructions: `The number row is the longest reach on the keyboard. The same fingers that type the upper row reach one row further: A for 1, S for 2, D for 3, F for 4 and 5, J for 6 and 7, K for 8, L for 9 and ; for 0.

Reach, press, and come back home. Numbers in text are usually short, so accuracy matters more than speed here.`,
      tips: [
        "Say the number in your head as you type it.",
        "5 and 6 are the hardest reaches: take them slowly.",
      ],
      newKeys: keysOf("1234567890"),
      focusKeys: keysOf("1234567890"),
      targetWpm: 15,
      targetAccuracy: 92,
      exercises: [
        {
          title: "Digits",
          type: "NUMBERS",
          config: { source: "keys", keys: "1234567890", wordCount: 30 },
        },
        {
          title: "Words and numbers",
          type: "NUMBERS",
          config: { source: "words", wordSet: "english-200", wordCount: 40, numbers: true },
        },
      ],
    },
    {
      slug: "shift-capitalization",
      unit: 1,
      title: "Shift and capitalization",
      description: "Capital letters with the opposite hand's Shift key.",
      instructions: `To type a capital letter, hold Shift with the little finger of the opposite hand: right Shift for letters typed by the left hand, left Shift for letters typed by the right hand.

Press Shift first, then the letter, then release both. Using the opposite hand keeps your typing hand free to reach.`,
      tips: [
        "Never use Caps Lock for single capitals.",
        "Release Shift promptly, or the next letter will be a capital too.",
      ],
      newKeys: ["Shift"],
      targetWpm: 20,
      targetAccuracy: 93,
      exercises: [
        {
          title: "Names and places",
          type: "CAPITALIZATION",
          config: {
            source: "text",
            text: "Anna and Omar met in Paris. Lucy flew to Tokyo with Sam. The River Thames runs through London. Ravi lives in Delhi and Mia in Oslo.",
          },
        },
        {
          title: "Capitals in context",
          type: "CAPITALIZATION",
          config: { source: "words", wordSet: "english-200", wordCount: 40, capitalization: true },
        },
      ],
    },
    {
      slug: "punctuation",
      unit: 2,
      title: "Punctuation",
      description: "Commas, full stops, question marks, quotes and more.",
      instructions: `Most punctuation is typed by the right little finger: the semicolon, the apostrophe, the slash and the hyphen. The comma and full stop belong to the right middle and ring fingers.

Question marks, exclamation marks, colons and quotation marks need Shift. Type the mark straight after the word, then the space.`,
      tips: [
        "A space comes after punctuation, never before it.",
        "Watch the difference between ; and :, and between ' and \".",
      ],
      targetWpm: 22,
      targetAccuracy: 93,
      exercises: [
        {
          title: "Sentences",
          type: "PUNCTUATION",
          config: { source: "words", wordSet: "english-200", wordCount: 45, punctuation: true },
        },
        {
          title: "Dialogue",
          type: "PUNCTUATION",
          config: {
            source: "text",
            text: `"Are you ready?" she asked. "Almost," he said; "give me a minute." It's 9:30, isn't it? Yes - and the train leaves at 9:45!`,
          },
        },
      ],
    },
    {
      slug: "touch-typing",
      unit: 2,
      kind: "CHECKPOINT",
      title: "Touch typing",
      description: "Full sentences without looking down.",
      instructions: `Touch typing means your eyes stay on the text while your fingers find the keys by feel. Cover your hands with a cloth if you are tempted to look.

This checkpoint mixes everything so far: capitals, punctuation and numbers in ordinary text.`,
      tips: [
        "Read a word ahead of the one you are typing.",
        "Keep a steady rhythm rather than bursts.",
      ],
      targetWpm: 25,
      targetAccuracy: 94,
      exercises: [
        {
          title: "Everything together",
          type: "WORDS",
          config: {
            source: "words",
            wordSet: "english-200",
            wordCount: 50,
            punctuation: true,
            capitalization: true,
            numbers: true,
          },
        },
        {
          title: "A paragraph",
          type: "PASSAGE",
          config: { source: "passage" },
          passage: "en-paragraph-2",
        },
      ],
    },
  ],
};

const advanced: SeedCourse = {
  slug: "typing-mastery",
  title: "Typing mastery: Advanced",
  description: "Train precision and then speed, ending with a timed long passage.",
  category: "SPEED_BUILDING",
  level: "ADVANCED",
  languageCode: "en",
  lessons: [
    {
      slug: "accuracy-training",
      unit: 1,
      title: "Accuracy training",
      description: "Every mistake must be fixed before you continue.",
      instructions: `In these exercises a wrong key does not move you forward: you must type the correct key to continue. In the last one, Backspace is disabled entirely.

Slow down until you rarely miss. Accuracy at a comfortable speed builds the patterns that make you fast later.`,
      tips: [
        "Aim for 98% or better before trying to go faster.",
        "If you miss the same key twice, pause and reset your hands.",
      ],
      targetAccuracy: 97,
      exercises: [
        {
          title: "Stop on error",
          type: "ACCURACY",
          config: { source: "words", wordSet: "english-200", wordCount: 40, stopOnError: true },
        },
        {
          title: "Punctuated, stop on error",
          type: "ACCURACY",
          config: {
            source: "words",
            wordSet: "english-200",
            wordCount: 40,
            punctuation: true,
            stopOnError: true,
          },
        },
        {
          title: "No corrections",
          type: "ACCURACY",
          config: {
            source: "words",
            wordSet: "english-200",
            wordCount: 40,
            noBackspace: true,
            targetAccuracy: 95,
          },
        },
      ],
    },
    {
      slug: "speed-development",
      unit: 1,
      title: "Speed development",
      description: "Short familiar words against the clock.",
      instructions: `Speed comes from rhythm and from typing whole words rather than letters. These exercises use short, familiar words so your fingers can run.

Push slightly beyond your comfortable pace. If accuracy drops below the target, ease off a little.`,
      tips: ["Think in words, not letters.", "Relax your shoulders: tension slows you down."],
      targetWpm: 45,
      targetAccuracy: 92,
      exercises: [
        {
          title: "Sprint",
          type: "SPEED",
          config: { source: "words", wordSet: "english-200", wordCount: 30 },
        },
        {
          title: "One-minute run",
          type: "SPEED",
          config: { source: "words", wordSet: "english-200", wordCount: 150, timeLimitSeconds: 60 },
        },
      ],
    },
    {
      slug: "mastery-checkpoint",
      unit: 2,
      kind: "CHECKPOINT",
      title: "Checkpoint: long passage",
      description: "Three minutes of continuous prose.",
      instructions: `A long passage tests stamina as well as speed. Settle into a pace you can hold for the whole time limit.`,
      tips: ["Breathe out on long words.", "Don't stop to admire a mistake; keep going."],
      targetWpm: 40,
      targetAccuracy: 94,
      timeLimitSeconds: 180,
      exercises: [
        {
          title: "Continuous prose",
          type: "STAMINA",
          config: { source: "passage" },
          passage: "long-learning-curve",
        },
      ],
    },
  ],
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
  beginner,
  intermediate,
  advanced,
  code,
  dataEntry,
  numpad,
  longForm,
  transcription,
  urdu,
];
