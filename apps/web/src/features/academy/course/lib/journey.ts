import {
  COURSE_LESSONS,
  type CourseLesson,
  type CourseLevel,
  type CourseRun,
  type LessonStatus,
} from "@typinglab/shared";

/** Where a lesson stands on the learning path. */
export type LessonState = "completed" | "current" | "open" | "locked";

export function lessonState(
  lesson: CourseLesson,
  statuses: ReadonlyMap<string, LessonStatus>,
  next: string | null,
): LessonState {
  const status = statuses.get(lesson.slug) ?? "LOCKED";
  if (status === "COMPLETED") return "completed";
  if (status === "LOCKED") return "locked";
  return lesson.slug === next ? "current" : "open";
}

/** The lesson to continue with: the first one not completed. */
export function nextLesson(completed: ReadonlySet<string>): CourseLesson | undefined {
  return COURSE_LESSONS.find((lesson) => !completed.has(lesson.slug));
}

/**
 * About how long a lesson takes: a couple of minutes for the teaching and guided steps,
 * two for each practice stage, and three more for a checkpoint.
 */
export function lessonMinutes(lesson: CourseLesson): number {
  return 3 + lesson.practice.length * 2 + (lesson.checkpoint ? 3 : 0);
}

/** "45 min", "1 h", "2 h 10 min". */
export function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${String(rest)} min`;
  return rest === 0 ? `${String(hours)} h` : `${String(hours)} h ${String(rest)} min`;
}

export function difficultyOf(level: number): "Beginner" | "Intermediate" | "Advanced" {
  if (level <= 2) return "Beginner";
  return level <= 4 ? "Intermediate" : "Advanced";
}

export interface StageProgress {
  done: number;
  total: number;
  share: number;
  minutes: number;
}

export function stageProgress(level: CourseLevel, completed: ReadonlySet<string>): StageProgress {
  const done = level.lessons.filter((lesson) => completed.has(lesson.slug)).length;
  const total = level.lessons.length;
  return {
    done,
    total,
    share: total === 0 ? 0 : done / total,
    minutes: level.lessons.reduce((sum, lesson) => sum + lessonMinutes(lesson), 0),
  };
}

/** Minutes left in the lessons not yet completed. */
export function minutesRemaining(completed: ReadonlySet<string>): number {
  return COURSE_LESSONS.filter((lesson) => !completed.has(lesson.slug)).reduce(
    (sum, lesson) => sum + lessonMinutes(lesson),
    0,
  );
}

/** "01", "02" … */
export function twoDigits(value: number): string {
  return String(value).padStart(2, "0");
}

function dayKey(date: Date): string {
  return `${String(date.getFullYear())}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;
}

/**
 * Days in a row with lesson practice (local time), counting back from today, or from
 * yesterday when there's been none yet today.
 */
export function practiceStreak(runs: readonly CourseRun[], now = new Date()): number {
  const days = new Set(runs.map((run) => dayKey(new Date(run.at))));
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!days.has(dayKey(day))) day.setDate(day.getDate() - 1);
  let streak = 0;
  while (days.has(dayKey(day))) {
    streak += 1;
    day.setDate(day.getDate() - 1);
  }
  return streak;
}

/** Pairs lessons into rows of two for the two-sided path. */
export function pairs<T>(items: readonly T[]): [T, T | undefined][] {
  const rows: [T, T | undefined][] = [];
  for (let index = 0; index < items.length; index += 2) {
    const first = items[index];
    if (first !== undefined) rows.push([first, items[index + 1]]);
  }
  return rows;
}
