import type {
  CourseCategory,
  Difficulty,
  ExamCriteria,
  LessonStatus,
  PassageKind,
} from "@typinglab/shared";

/** Display labels and descriptions for academy content (no React, easy to test). */

export const CATEGORY_LABELS: Record<CourseCategory, string> = {
  TOUCH_TYPING: "Touch typing",
  SPEED_BUILDING: "Speed",
  PUNCTUATION_NUMBERS: "Punctuation and numbers",
  CODE: "Programming",
  DATA_ENTRY: "Data entry",
  TRANSCRIPTION: "Transcription",
  JOB_EXAM: "Job exams",
  NUMPAD: "Numeric keypad",
  LONG_FORM: "Long-form",
  MULTILINGUAL: "Multilingual",
};

export const LEVEL_LABELS: Record<Difficulty, string> = {
  BEGINNER: "Beginner",
  INTERMEDIATE: "Intermediate",
  ADVANCED: "Advanced",
};

export const LEVELS: readonly Difficulty[] = ["BEGINNER", "INTERMEDIATE", "ADVANCED"];

/** Courses that teach the keyboard row by row are the "levels"; the rest are specialised. */
const LEVEL_CATEGORIES: ReadonlySet<CourseCategory> = new Set([
  "TOUCH_TYPING",
  "PUNCTUATION_NUMBERS",
  "SPEED_BUILDING",
]);
export const isLevelCourse = (category: CourseCategory) => LEVEL_CATEGORIES.has(category);

export const STATUS_LABELS: Record<LessonStatus, string> = {
  LOCKED: "Locked",
  AVAILABLE: "Start",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
};

export const PASSAGE_KIND_LABELS: Record<PassageKind, string> = {
  QUOTE: "Quote",
  PARAGRAPH: "Prose passage",
  CODE: "Source code",
  TRANSCRIPTION: "Transcription",
  DATA_ENTRY: "Data entry",
};

export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${String(seconds)} seconds`;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  const label = `${String(minutes)} minute${minutes === 1 ? "" : "s"}`;
  return rest === 0 ? label : `${label} ${String(rest)} s`;
}

/** The pass criteria as short sentences, in judging order. */
export function describeCriteria(criteria: ExamCriteria): string[] {
  const lines: string[] = [];
  if (criteria.minWpm !== null) {
    lines.push(
      `At least ${String(criteria.minWpm)} wpm ${criteria.speedBasis === "NET" ? "net (correct characters only)" : "gross (every keystroke)"}`,
    );
  }
  if (criteria.minAccuracy !== null)
    lines.push(`At least ${String(criteria.minAccuracy)}% accuracy`);
  if (criteria.maxErrors !== null) {
    lines.push(
      criteria.errorMode === "KEYSTROKES"
        ? `No more than ${String(criteria.maxErrors)} wrong keystrokes, corrected or not`
        : `No more than ${String(criteria.maxErrors)} uncorrected errors`,
    );
  }
  if (criteria.requireCompletion) lines.push("The whole passage typed before time runs out");
  return lines;
}

/** Lesson instructions are plain text; blank lines separate paragraphs. */
export const paragraphs = (text: string) =>
  text
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
