import { randomInt } from "node:crypto";

import {
  buildExerciseSetup,
  createSeededRandom,
  CUSTOM_TEXT_MAX,
  examCheckSchema,
  examCriteriaSchema,
  graphemes,
  languageCodeSchema,
  lessonExerciseConfigSchema,
  MAX_SEED,
  type ExamAttemptItem,
  type ExamCriteria,
  type ExamDetail,
  type ExamReport,
  type ExamSession,
  type ExamsQuery,
  type ExamSummary,
} from "@typinglab/shared";
import { z } from "zod";

import { contentCache } from "../../utils/cache.js";
import { HttpError } from "../../utils/http-error.js";
import { issueAttempt } from "../tests/tests.service.js";
import { examsRepository, type ExamAttemptRow, type ExamRow } from "./exams.repository.js";

const RECENT_ATTEMPTS = 5;
const HISTORY_LIMIT = 50;
const WEAKEST_KEYS = 6;

const cachedExams = (query: ExamsQuery) =>
  contentCache.get(`exams:list:${JSON.stringify(query)}`, () =>
    examsRepository.listPublished(query),
  );
const cachedExam = (slug: string) =>
  contentCache.get(`exams:exam:${slug}`, () => examsRepository.findPublished(slug));

export function criteriaOf(exam: ExamRow): ExamCriteria {
  return {
    durationSeconds: exam.durationSeconds,
    minWpm: exam.minWpm,
    speedBasis: exam.speedBasis,
    minAccuracy: exam.minAccuracy,
    maxErrors: exam.maxErrors,
    errorMode: exam.errorMode,
    requireCompletion: exam.requireCompletion,
  };
}

function toSummary(exam: ExamRow): ExamSummary {
  return {
    id: exam.id,
    slug: exam.slug,
    title: exam.title,
    description: exam.description,
    languageCode: exam.languageCode,
    difficulty: exam.difficulty,
    criteria: criteriaOf(exam),
    allowBackspace: exam.allowBackspace,
    showLiveStats: exam.showLiveStats,
    maxAttemptsPerDay: exam.maxAttemptsPerDay,
    passage: {
      // The database guarantees a fixed passage or a kind (exam_templates_passage_source).
      kind: exam.passage?.kind ?? exam.passageKind ?? "PARAGRAPH",
      title: exam.passage?.title ?? null,
    },
  };
}

function toAttemptItem(row: ExamAttemptRow): ExamAttemptItem {
  return {
    attemptId: row.attemptId,
    exam: row.template,
    passed: row.passed,
    wpm: row.attempt.result?.wpm ?? null,
    accuracy: row.attempt.result?.accuracy ?? null,
    integrity: row.attempt.integrityStatus,
    startedAt: row.attempt.startedAt.toISOString(),
    completedAt: row.attempt.completedAt?.toISOString() ?? null,
  };
}

const startOfUtcDay = (now: Date) => new Date(now.toISOString().slice(0, 10));

export async function listExams(query: ExamsQuery): Promise<ExamSummary[]> {
  return (await cachedExams(query)).map(toSummary);
}

export async function getExam(
  slug: string,
  userId: string | undefined,
  now = new Date(),
): Promise<ExamDetail> {
  const exam = await cachedExam(slug);
  if (!exam) throw HttpError.notFound("Exam");
  if (!userId) return { ...toSummary(exam), attempts: null };
  const [today, recent] = await Promise.all([
    examsRepository.countSince(userId, exam.id, startOfUtcDay(now)),
    examsRepository.attempts(userId, exam.id, RECENT_ATTEMPTS),
  ]);
  return {
    ...toSummary(exam),
    attempts: {
      today,
      remainingToday:
        exam.maxAttemptsPerDay === null ? null : Math.max(0, exam.maxAttemptsPerDay - today),
      recent: recent.map(toAttemptItem),
    },
  };
}

export async function listAttempts(userId: string): Promise<ExamAttemptItem[]> {
  return (await examsRepository.attempts(userId, undefined, HISTORY_LIMIT)).map(toAttemptItem);
}

/** Text long enough for a typist at 60 wpm to type for the whole time limit. */
const preferredLength = (durationSeconds: number) => Math.min(CUSTOM_TEXT_MAX, durationSeconds * 5);

/** The template's fixed passage, or a seeded random active passage of its kind. */
async function choosePassage(exam: ExamRow, random: () => number) {
  if (exam.passageId) return examsRepository.findPassage(exam.passageId);
  if (!exam.passageKind) return null;
  const ids = await examsRepository.passageIds(
    exam.languageCode,
    exam.passageKind,
    preferredLength(exam.durationSeconds),
  );
  const id = ids[Math.floor(random() * ids.length)];
  return id ? examsRepository.findPassage(id) : null;
}

/**
 * Starts a sitting: enforces the daily limit, picks the passage (fixed, or a seeded random
 * active passage of the template's kind) and issues a time-limited custom test. The
 * criteria are copied onto the sitting so later template edits never change its verdict.
 */
export async function startExam(
  userId: string,
  slug: string,
  now = new Date(),
): Promise<ExamSession> {
  const exam = await cachedExam(slug);
  if (!exam) throw HttpError.notFound("Exam");

  if (exam.maxAttemptsPerDay !== null) {
    const today = await examsRepository.countSince(userId, exam.id, startOfUtcDay(now));
    if (today >= exam.maxAttemptsPerDay) {
      throw new HttpError("CONFLICT", "You have used today's attempts for this exam");
    }
  }

  const seed = randomInt(0, MAX_SEED + 1);
  const random = createSeededRandom(seed);
  const passage = await choosePassage(exam, random);
  if (!passage) throw new HttpError("SERVICE_UNAVAILABLE", "No passage is available for this exam");

  const setup = buildExerciseSetup(
    lessonExerciseConfigSchema.parse({
      source: "passage",
      noBackspace: !exam.allowBackspace,
      timeLimitSeconds: exam.durationSeconds,
    }),
    {
      language: languageCodeSchema.safeParse(exam.languageCode).data ?? "en",
      passage: passage.content,
    },
    seed,
  );
  const criteria = criteriaOf(exam);
  const issued = await issueAttempt(
    userId,
    setup,
    seed,
    {
      context: "EXAM",
      passageId: passage.id,
      exam: { templateId: exam.id, criteria },
    },
    now,
  );

  return {
    ...issued,
    exam: {
      slug: exam.slug,
      title: exam.title,
      criteria,
      showLiveStats: exam.showLiveStats,
      passageTitle: passage.title,
    },
  };
}

const speedSamplesSchema = z.array(
  z.object({ second: z.number(), wpm: z.number(), raw: z.number(), errors: z.number() }).loose(),
);

const keyStatsSchema = z
  .record(z.string(), z.object({ presses: z.number(), errors: z.number() }).loose())
  .catch({});

/** The result report of a sitting. Only its owner can see it. */
export async function getReport(userId: string, attemptId: string): Promise<ExamReport> {
  const sitting = await examsRepository.findReport(attemptId);
  if (sitting?.attempt.userId !== userId) throw HttpError.notFound("Exam result");
  const { attempt } = sitting;
  const result = attempt.result;
  const characters = graphemes(attempt.test.content).length;

  const keyStats = keyStatsSchema.parse(result?.keyStats ?? {});
  const weakestKeys = Object.entries(keyStats)
    .filter(([key, stat]) => stat.errors > 0 && key.trim() !== "")
    .map(([key, stat]) => ({ key, presses: stat.presses, errors: stat.errors }))
    .sort((a, b) => b.errors / b.presses - a.errors / a.presses || b.errors - a.errors)
    .slice(0, WEAKEST_KEYS);

  const typed = result ? result.correctChars + result.incorrectChars + result.missedChars : 0;
  return {
    attemptId,
    exam: sitting.template,
    criteria: examCriteriaSchema.parse(sitting.criteria),
    status: attempt.status,
    passed: sitting.passed,
    checks: z
      .array(examCheckSchema)
      .catch([])
      .parse(sitting.checks ?? []),
    integrity: { status: attempt.integrityStatus, flags: attempt.integrityFlags },
    result: result && {
      wpm: result.wpm,
      rawWpm: result.rawWpm,
      accuracy: result.accuracy,
      consistency: result.consistency,
      correctChars: result.correctChars,
      incorrectChars: result.incorrectChars,
      extraChars: result.extraChars,
      missedChars: result.missedChars,
      durationMs: result.durationMs,
    },
    passage: {
      title: attempt.test.passage?.title ?? null,
      kind: attempt.test.passage?.kind ?? null,
      attribution: attempt.test.passage?.attribution ?? null,
      characters,
    },
    progress: result && characters > 0 ? Math.min(1, typed / characters) : null,
    speed: speedSamplesSchema
      .catch([])
      .parse(result?.speedSamples ?? [])
      .map((sample) => ({
        second: sample.second,
        wpm: sample.wpm,
        raw: sample.raw,
        errors: sample.errors,
      })),
    weakestKeys,
    mistakes: attempt.errors.map((error) => ({
      expected: error.expectedWord,
      typed: error.typedWord,
    })),
    startedAt: attempt.startedAt.toISOString(),
    completedAt: attempt.completedAt?.toISOString() ?? null,
  };
}
