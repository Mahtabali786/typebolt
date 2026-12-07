import type {
  Difficulty,
  ExamErrorMode,
  ExamSpeedBasis,
  PassageKind,
} from "../../src/generated/prisma/client.js";

/** Seeded examination templates; edited afterwards through the admin content manager. */
export interface SeedExam {
  slug: string;
  title: string;
  description: string;
  languageCode: string;
  difficulty: Difficulty;
  durationSeconds: number;
  /** A fixed passage (by slug) or a random passage of a kind. */
  passage?: string;
  passageKind?: PassageKind;
  minWpm?: number;
  speedBasis?: ExamSpeedBasis;
  minAccuracy?: number;
  maxErrors?: number;
  errorMode?: ExamErrorMode;
  requireCompletion?: boolean;
  allowBackspace?: boolean;
  showLiveStats?: boolean;
  maxAttemptsPerDay?: number;
}

export const SEED_EXAMS: readonly SeedExam[] = [
  {
    slug: "quick-assessment",
    title: "Quick assessment",
    description:
      "A one-minute warm-up exam with live statistics. Pass with 20 wpm at 90% accuracy.",
    languageCode: "en",
    difficulty: "BEGINNER",
    durationSeconds: 60,
    passageKind: "PARAGRAPH",
    minWpm: 20,
    minAccuracy: 90,
    showLiveStats: true,
  },
  {
    slug: "office-typist",
    title: "Office typist (30 wpm)",
    description:
      "A five-minute copy-typing test of the kind used for clerical posts. Net speed of 30 wpm, 92% accuracy and no more than 10 uncorrected errors.",
    languageCode: "en",
    difficulty: "INTERMEDIATE",
    durationSeconds: 300,
    passageKind: "PARAGRAPH",
    minWpm: 30,
    minAccuracy: 92,
    maxErrors: 10,
    maxAttemptsPerDay: 3,
  },
  {
    slug: "senior-typist-no-backspace",
    title: "Senior typist (40 wpm, no corrections)",
    description:
      "Ten minutes with Backspace disabled, judged on gross speed and a strict limit on wrong keystrokes.",
    languageCode: "en",
    difficulty: "ADVANCED",
    durationSeconds: 600,
    passage: "long-night-train",
    minWpm: 40,
    speedBasis: "GROSS",
    maxErrors: 25,
    errorMode: "KEYSTROKES",
    allowBackspace: false,
    maxAttemptsPerDay: 2,
  },
  {
    slug: "data-entry-operator",
    title: "Data-entry operator",
    description:
      "Three minutes of records and figures. Accuracy matters most: 97% with at most 5 uncorrected errors.",
    languageCode: "en",
    difficulty: "INTERMEDIATE",
    durationSeconds: 180,
    passageKind: "DATA_ENTRY",
    minWpm: 20,
    minAccuracy: 97,
    maxErrors: 5,
    maxAttemptsPerDay: 3,
  },
  {
    slug: "transcriptionist",
    title: "Transcriptionist",
    description: "Reproduce a dictated document exactly and completely within four minutes.",
    languageCode: "en",
    difficulty: "INTERMEDIATE",
    durationSeconds: 240,
    passageKind: "TRANSCRIPTION",
    minAccuracy: 95,
    requireCompletion: true,
  },
  {
    slug: "developer-typing",
    title: "Developer typing",
    description: "Two minutes of real code: 25 wpm at 92% accuracy.",
    languageCode: "en",
    difficulty: "INTERMEDIATE",
    durationSeconds: 120,
    passageKind: "CODE",
    minWpm: 25,
    minAccuracy: 92,
  },
];
