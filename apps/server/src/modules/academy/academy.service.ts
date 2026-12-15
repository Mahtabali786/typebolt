import { randomInt } from "node:crypto";

import {
  addToTally,
  buildExerciseSetup,
  languageCodeSchema,
  lessonExerciseConfigSchema,
  MAX_SEED,
  type CourseDetail,
  type CourseJournal,
  type KeyTally,
  type CoursesQuery,
  type CourseSummary,
  type LanguageCode,
  type LessonDetail,
  type LessonExerciseConfig,
  type LessonOutline,
  type LessonSession,
  type LessonStatus,
} from "@typinglab/shared";

import { z } from "zod";

import { logger } from "../../utils/logger.js";
import { contentCache } from "../../utils/cache.js";
import { HttpError } from "../../utils/http-error.js";
import { issueAttempt } from "../tests/tests.service.js";
import { academyRepository, type CourseWithLessons } from "./academy.repository.js";
import { lessonStatuses, markLessonStarted } from "./academy.progress.js";

/** Long passages and stamina lessons get more time to be submitted. */
const EXERCISE_EXTRA_LIFETIME_MS = 15 * 60_000;

// --- Public content (cached; identical for every user) --------------------------------------

const cachedCourses = (query: CoursesQuery) =>
  contentCache.get(`academy:courses:${JSON.stringify(query)}`, () =>
    academyRepository.listPublishedCourses(query),
  );

const cachedCourse = (slug: string) =>
  contentCache.get(`academy:course:${slug}`, () => academyRepository.findPublishedCourse(slug));

const cachedLesson = (course: string, lesson: string) =>
  contentCache.get(`academy:lesson:${course}:${lesson}`, () =>
    academyRepository.findPublishedLesson(course, lesson),
  );

/** Stored configs are validated on write; a row that still fails is skipped, not served. */
function parseConfig(config: unknown, exerciseId: string): LessonExerciseConfig | null {
  const parsed = lessonExerciseConfigSchema.safeParse(config);
  if (!parsed.success) logger.warn("Invalid lesson exercise config", { exerciseId });
  return parsed.success ? parsed.data : null;
}

/** Engine language for a content language; unsupported languages type as plain custom text. */
const engineLanguage = (code: string): LanguageCode =>
  languageCodeSchema.safeParse(code).data ?? "en";

// --- Views ----------------------------------------------------------------------------------

function outline(
  lesson: CourseWithLessons["lessons"][number],
  status: LessonStatus,
): LessonOutline {
  const { _count, ...rest } = lesson;
  return { ...rest, exerciseCount: _count.exercises, status };
}

function summary(course: CourseWithLessons, completed: number | null): CourseSummary {
  return {
    id: course.id,
    slug: course.slug,
    title: course.title,
    description: course.description,
    category: course.category,
    level: course.level,
    languageCode: course.languageCode,
    lessonCount: course.lessons.length,
    progress: completed === null ? null : { completed, total: course.lessons.length },
  };
}

export async function listCourses(
  query: CoursesQuery,
  userId: string | undefined,
): Promise<CourseSummary[]> {
  const courses = await cachedCourses(query);
  const progress = userId
    ? await academyRepository.progress(
        userId,
        courses.flatMap((course) => course.lessons.map((lesson) => lesson.id)),
      )
    : null;
  return courses.map((course) =>
    summary(
      course,
      progress
        ? course.lessons.filter((lesson) => progress.get(lesson.id) === "COMPLETED").length
        : null,
    ),
  );
}

async function courseWithStatuses(slug: string, userId: string | undefined) {
  const course = await cachedCourse(slug);
  if (!course) throw HttpError.notFound("Course");
  const ids = course.lessons.map((lesson) => lesson.id);
  const progress = userId ? await academyRepository.progress(userId, ids) : null;
  return { course, statuses: lessonStatuses(ids, progress), signedIn: progress !== null };
}

export async function getCourse(slug: string, userId: string | undefined): Promise<CourseDetail> {
  const { course, statuses, signedIn } = await courseWithStatuses(slug, userId);
  const completed = statuses.filter((status) => status === "COMPLETED").length;
  return {
    ...summary(course, signedIn ? completed : null),
    lessons: course.lessons.map((lesson, index) => outline(lesson, statuses[index] ?? "LOCKED")),
  };
}

export async function getLesson(
  courseSlug: string,
  lessonSlug: string,
  userId: string | undefined,
): Promise<LessonDetail> {
  const [{ course, statuses }, lesson] = await Promise.all([
    courseWithStatuses(courseSlug, userId),
    cachedLesson(courseSlug, lessonSlug),
  ]);
  const index = course.lessons.findIndex((item) => item.id === lesson?.id);
  const outlineRow = course.lessons[index];
  if (!lesson || !outlineRow) throw HttpError.notFound("Lesson");

  const exercises = lesson.exercises.flatMap((exercise) => {
    const config = parseConfig(exercise.config, exercise.id);
    return config ? [{ ...exercise, config }] : [];
  });
  const runs = userId
    ? await academyRepository.runs(
        userId,
        exercises.map((exercise) => exercise.id),
      )
    : [];

  const link = (item: CourseWithLessons["lessons"][number] | undefined) =>
    item ? { slug: item.slug, title: item.title } : null;

  return {
    ...outline(outlineRow, statuses[index] ?? "LOCKED"),
    course: { slug: course.slug, title: course.title, languageCode: course.languageCode },
    instructions: lesson.instructions,
    tips: lesson.tips,
    focusKeys: lesson.focusKeys,
    exercises: exercises.map((exercise) => {
      const own = runs.filter((run) => run.exerciseId === exercise.id && run.attempt.result);
      // Best: a pass before a fail, then the fastest.
      const best = own
        .map((run) => ({
          passed: run.passed === true,
          wpm: run.attempt.result?.wpm ?? 0,
          accuracy: run.attempt.result?.accuracy ?? 0,
        }))
        .sort((a, b) => Number(b.passed) - Number(a.passed) || b.wpm - a.wpm)[0];
      return {
        id: exercise.id,
        position: exercise.position ?? 0,
        type: exercise.type,
        title: exercise.title,
        description: exercise.description,
        targets: {
          wpm: exercise.config.targetWpm ?? lesson.targetWpm,
          accuracy: exercise.config.targetAccuracy ?? lesson.targetAccuracy,
        },
        rules: {
          stopOnError: exercise.config.stopOnError,
          noBackspace: exercise.config.noBackspace,
          timeLimitSeconds: exercise.config.timeLimitSeconds,
        },
        best: best ?? null,
      };
    }),
    previous: link(course.lessons[index - 1]),
    next: link(course.lessons[index + 1]),
  };
}

// --- Playing an exercise --------------------------------------------------------------------

/**
 * Generates an exercise's text on the server and issues it as a lesson test. The client
 * plays it and submits it through the regular submission endpoint, which re-scores it,
 * judges it against the targets stored here and updates lesson progress.
 */
export async function startExercise(
  userId: string,
  exerciseId: string,
  now = new Date(),
): Promise<LessonSession> {
  const exercise = await academyRepository.findExerciseToStart(exerciseId);
  const lesson = exercise?.lesson;
  if (!exercise || !lesson) throw HttpError.notFound("Exercise");

  const { course, statuses } = await courseWithStatuses(lesson.course.slug, userId);
  const index = course.lessons.findIndex((item) => item.id === lesson.id);
  if (statuses[index] === "LOCKED") {
    throw new HttpError("FORBIDDEN", "Complete the previous lesson to unlock this one");
  }

  const config = parseConfig(exercise.config, exercise.id);
  if (!config) throw new HttpError("SERVICE_UNAVAILABLE", "This exercise is not available");
  const wordSet =
    config.source === "words" && config.wordSet
      ? await contentCache.get(`academy:words:${config.wordSet}`, () =>
          academyRepository.findWordSetWords(config.wordSet ?? ""),
        )
      : null;

  const seed = randomInt(0, MAX_SEED + 1);
  const setup = buildExerciseSetup(
    // The lesson's time limit applies unless the exercise sets its own.
    { ...config, timeLimitSeconds: config.timeLimitSeconds || (lesson.timeLimitSeconds ?? 0) },
    {
      language: engineLanguage(lesson.course.languageCode),
      ...(wordSet && { words: wordSet.words }),
      ...(exercise.passage && { passage: exercise.passage.content }),
    },
    seed,
  );
  const targets = {
    wpm: config.targetWpm ?? lesson.targetWpm,
    accuracy: config.targetAccuracy ?? lesson.targetAccuracy,
  };

  const issued = await issueAttempt(
    userId,
    setup,
    seed,
    {
      context: "LESSON",
      ...(exercise.passageId && { passageId: exercise.passageId }),
      exercise: {
        exerciseId: exercise.id,
        focusKeys: lesson.focusKeys,
        difficultyLevel: 1,
        targetWpm: targets.wpm,
        targetAccuracy: targets.accuracy,
      },
    },
    now,
    EXERCISE_EXTRA_LIFETIME_MS,
  );
  await markLessonStarted(userId, lesson.id, now);
  return { ...issued, exercise: { id: exercise.id, title: exercise.title, targets } };
}

// --- Course journal -------------------------------------------------------------------------

/** How many recent runs the journal covers. */
const JOURNAL_RUNS = 200;

const keyStatsSchema = z.record(
  z.string(),
  z.object({ presses: z.number(), errors: z.number() }).loose(),
);

/**
 * A learner's practice history in a course and the keys they mistype, from their verified
 * lesson runs: the web app turns it into progress charts, weak keys and milestones.
 */
export async function getCourseJournal(userId: string, courseSlug: string): Promise<CourseJournal> {
  const course = await cachedCourse(courseSlug);
  if (!course) throw HttpError.notFound("Course");
  const rows = await academyRepository.courseRuns(userId, courseSlug, JOURNAL_RUNS);
  let keys: KeyTally = {};
  const runs = rows.flatMap((row) => {
    const result = row.attempt.result;
    const lesson = row.exercise.lesson?.slug;
    if (!result || !lesson) return [];
    const stats = keyStatsSchema.safeParse(result.keyStats);
    if (stats.success) keys = addToTally(keys, stats.data);
    return [
      {
        lesson,
        stage: Math.max(0, (row.exercise.position ?? 1) - 1),
        wpm: result.wpm,
        accuracy: result.accuracy,
        passed: row.passed === true,
        at: result.createdAt.toISOString(),
      },
    ];
  });
  return { runs, keys };
}
