import { randomUUID } from "node:crypto";

import type { KeyStat } from "@typinglab/shared";

import type { Prisma, TestMode, TestVariant } from "../../generated/prisma/client.js";
import { Prisma as Sql } from "../../generated/prisma/client.js";
import { prisma } from "../../services/database.js";
import { GUEST_IMPORT_FLAG } from "./tests.integrity.js";

type Db = Prisma.TransactionClient;

export interface NewTest {
  userId: string;
  mode: TestMode;
  variant: TestVariant;
  languageCode: string;
  durationSeconds: number | null;
  wordCount: number | null;
  punctuation: boolean;
  numbers: boolean;
  seed: number;
  content: string;
  configKey: string;
  setup: Prisma.InputJsonValue;
  expiresAt: Date;
}

/** A practice drill attached to an issued test. */
export interface IssuedExercise {
  exerciseId: string;
  focusKeys: string[];
  difficultyLevel: number;
  targetWpm: number | null;
  targetAccuracy: number | null;
}

export interface IssueOptions {
  context: "TEST" | "PRACTICE" | "LESSON" | "EXAM" | "COMPETITION" | "CHALLENGE" | "CONTEST";
  exercise?: IssuedExercise;
  /** The passage the text was taken from (lessons and exams). */
  passageId?: string;
  /** An exam sitting, with the template's criteria frozen at issue time. */
  exam?: { templateId: string; criteria: Prisma.InputJsonValue };
  /** A daily or weekly challenge; the verdict is filled in on submission. */
  challengeId?: string;
  /** A typing competition; the standing is updated on submission. */
  contestId?: string;
  /** A test typed before sign-up: its id from the browser and when it was typed. */
  imported?: { id: string; startedAt: Date };
}

export interface CompletedAttempt {
  attemptId: string;
  userId: string;
  completedAt: Date;
  integrityStatus: "VERIFIED" | "FLAGGED";
  integrityFlags: string[];
  result: Omit<Prisma.TypingResultUncheckedCreateInput, "attemptId">;
  replay: { keystrokes: Uint8Array<ArrayBuffer>; retainUntil: Date | null };
  mistakes: { wordIndex: number; expectedWord: string; typedWord: string }[];
  stats: {
    day: Date;
    languageCode: string;
    mode: TestMode;
    keys: Record<string, KeyStat>;
    bigrams: Record<string, KeyStat>;
  };
  personalRecord: { configKey: string } | null;
  /** Drill verdict, for practice and lesson attempts. */
  exercisePassed: boolean | null;
  /** Exam verdict, for exam sittings. */
  exam: { passed: boolean; checks: Prisma.InputJsonValue } | null;
  /** Challenge verdict; a pass earns the reward unless this player already has it. */
  challenge: { challengeId: string; passed: boolean; xpReward: number } | null;
  /** A counted competition result (verified, started while it ran). */
  contest: ContestResult | null;
}

export interface ContestResult {
  contestId: string;
  wpm: number;
  accuracy: number;
  correctChars: number;
  incorrectChars: number;
  correctWords: number;
  wrongWords: number;
}

/** The player's standing after a counted competition result. */
export interface ContestStandingAfter {
  improved: boolean;
  rank: number;
  bestWpm: number;
}

/** What a submission saved, or null if the attempt was already completed. */
export interface SavedAttempt {
  /** XP paid for the challenge on this submission (0 when not a first pass). */
  challengeXp: number;
  contest: ContestStandingAfter | null;
}

/**
 * Leaves out tests moved from a visitor's browser (`a` is typing_attempts). IS NOT TRUE, because
 * a row written without flags holds NULL, and must still count.
 */
export const NOT_IMPORTED = Sql.sql`(${GUEST_IMPORT_FLAG} = ANY(a.integrity_flags)) IS NOT TRUE`;

/** Bulk-merges per-key/bigram statistics into the daily aggregate with a single statement. */
async function upsertKeyPerformance(
  db: Db,
  userId: string,
  stats: CompletedAttempt["stats"],
): Promise<void> {
  const rows = [
    ...Object.entries(stats.keys).map(([sequence, stat]) => ({ kind: "KEY", sequence, stat })),
    ...Object.entries(stats.bigrams).map(([sequence, stat]) => ({
      kind: "BIGRAM",
      sequence,
      stat,
    })),
  ];
  if (rows.length === 0) return;
  await db.$executeRaw`
    INSERT INTO key_performance (user_id, day, language_code, mode, kind, sequence, presses, errors, total_latency_ms)
    SELECT ${userId}::uuid, ${stats.day}::date, ${stats.languageCode}, ${stats.mode}::"TestMode",
           kind::"KeyStatKind", sequence, presses, errors, latency
    FROM unnest(
      ${rows.map((row) => row.kind)}::text[],
      ${rows.map((row) => row.sequence)}::text[],
      ${rows.map((row) => row.stat.presses)}::int[],
      ${rows.map((row) => row.stat.errors)}::int[],
      ${rows.map((row) => Math.round(row.stat.totalLatencyMs))}::bigint[]
    ) AS incoming(kind, sequence, presses, errors, latency)
    ON CONFLICT (user_id, day, language_code, mode, kind, sequence) DO UPDATE SET
      presses = key_performance.presses + EXCLUDED.presses,
      errors = key_performance.errors + EXCLUDED.errors,
      total_latency_ms = key_performance.total_latency_ms + EXCLUDED.total_latency_ms`;
}

/**
 * Stores a challenge verdict and, on the player's first pass, pays the XP. The profile row
 * is locked first so two concurrent passes can't both see "not rewarded yet"; the partial
 * unique index on rewarded attempts backs this up.
 */
async function judgeChallenge(
  db: Db,
  data: CompletedAttempt,
  challenge: NonNullable<CompletedAttempt["challenge"]>,
): Promise<number> {
  const key = { attemptId_userId: { attemptId: data.attemptId, userId: data.userId } };
  if (!challenge.passed) {
    await db.challengeAttempt.update({ where: key, data: { passed: false } });
    return 0;
  }
  await db.$queryRaw`SELECT 1 FROM user_profiles WHERE user_id = ${data.userId}::uuid FOR UPDATE`;
  const already = await db.challengeAttempt.findFirst({
    where: { challengeId: challenge.challengeId, userId: data.userId, rewarded: true },
    select: { attemptId: true },
  });
  await db.challengeAttempt.update({ where: key, data: { passed: true, rewarded: !already } });
  if (already || challenge.xpReward === 0) return 0;
  await db.userProfile.updateMany({
    where: { userId: data.userId },
    data: { xp: { increment: challenge.xpReward } },
  });
  return challenge.xpReward;
}

/**
 * Counts a competition result: one atomic upsert keeps the player's best (faster, or as fast
 * and more accurate) and their number of tries, then the competition's counters, then the
 * player's rank (fastest first, an earlier best breaking ties).
 */
async function recordContestResult(
  db: Db,
  data: CompletedAttempt,
  contest: ContestResult,
): Promise<ContestStandingAfter> {
  const [row] = await db.$queryRaw<
    { inserted: boolean; improved: boolean; wpm: number; best_at: Date }[]
  >`
    INSERT INTO contest_entries AS e (id, contest_id, user_id, attempts, best_attempt_id, wpm, accuracy,
      correct_chars, incorrect_chars, correct_words, wrong_words, best_at)
    VALUES (${randomUUID()}::uuid, ${contest.contestId}::uuid, ${data.userId}::uuid, 1,
      ${data.attemptId}::uuid, ${contest.wpm}, ${contest.accuracy}, ${contest.correctChars},
      ${contest.incorrectChars}, ${contest.correctWords}, ${contest.wrongWords}, ${data.completedAt})
    ON CONFLICT (contest_id, user_id) DO UPDATE SET
      attempts = e.attempts + 1,
      best_attempt_id = CASE WHEN (EXCLUDED.wpm > e.wpm OR (EXCLUDED.wpm = e.wpm AND EXCLUDED.accuracy > e.accuracy)) THEN EXCLUDED.best_attempt_id ELSE e.best_attempt_id END,
      wpm = CASE WHEN (EXCLUDED.wpm > e.wpm OR (EXCLUDED.wpm = e.wpm AND EXCLUDED.accuracy > e.accuracy)) THEN EXCLUDED.wpm ELSE e.wpm END,
      accuracy = CASE WHEN (EXCLUDED.wpm > e.wpm OR (EXCLUDED.wpm = e.wpm AND EXCLUDED.accuracy > e.accuracy)) THEN EXCLUDED.accuracy ELSE e.accuracy END,
      correct_chars = CASE WHEN (EXCLUDED.wpm > e.wpm OR (EXCLUDED.wpm = e.wpm AND EXCLUDED.accuracy > e.accuracy)) THEN EXCLUDED.correct_chars ELSE e.correct_chars END,
      incorrect_chars = CASE WHEN (EXCLUDED.wpm > e.wpm OR (EXCLUDED.wpm = e.wpm AND EXCLUDED.accuracy > e.accuracy)) THEN EXCLUDED.incorrect_chars ELSE e.incorrect_chars END,
      correct_words = CASE WHEN (EXCLUDED.wpm > e.wpm OR (EXCLUDED.wpm = e.wpm AND EXCLUDED.accuracy > e.accuracy)) THEN EXCLUDED.correct_words ELSE e.correct_words END,
      wrong_words = CASE WHEN (EXCLUDED.wpm > e.wpm OR (EXCLUDED.wpm = e.wpm AND EXCLUDED.accuracy > e.accuracy)) THEN EXCLUDED.wrong_words ELSE e.wrong_words END,
      best_at = CASE WHEN (EXCLUDED.wpm > e.wpm OR (EXCLUDED.wpm = e.wpm AND EXCLUDED.accuracy > e.accuracy)) THEN EXCLUDED.best_at ELSE e.best_at END
    RETURNING (xmax = 0) AS inserted, best_attempt_id = ${data.attemptId}::uuid AS improved,
      wpm, best_at`;
  if (!row) throw new Error("Competition entry was not written");
  await db.contest.update({
    where: { id: contest.contestId },
    data: { finished: { increment: 1 }, ...(row.inserted && { participants: { increment: 1 } }) },
  });
  const ahead = await db.contestEntry.count({
    where: {
      contestId: contest.contestId,
      OR: [{ wpm: { gt: row.wpm } }, { wpm: row.wpm, bestAt: { lt: row.best_at } }],
    },
  });
  return { improved: row.improved, rank: ahead + 1, bestWpm: row.wpm };
}

export const testsRepository = {
  /** A report for moderators about an attempt, opened by the system (no reporter). */
  async reportForReview(attemptId: string, userId: string, flags: string[]) {
    await prisma.reportedContent.create({
      data: {
        reporterId: null,
        targetType: "ATTEMPT",
        targetId: attemptId,
        subjectUserId: userId,
        reason: "CHEATING",
        details: `Automatic review of a ranked race: unusual keystroke rhythm (${flags.join(", ")}). The result stands until a moderator decides.`,
      },
    });
  },

  /** Creates the issued test and the user's in-progress attempt together. */
  async createIssuedTest(data: NewTest, options: IssueOptions = { context: "TEST" }) {
    const { userId, expiresAt, ...test } = data;
    const { exercise, exam, challengeId, contestId, imported } = options;
    return prisma.typingAttempt.create({
      data: {
        user: { connect: { id: userId } },
        context: options.context,
        ...imported,
        expiresAt,
        test: { create: { ...test, ...(options.passageId && { passageId: options.passageId }) } },
        ...(exam && {
          examAttempt: {
            create: { template: { connect: { id: exam.templateId } }, criteria: exam.criteria },
          },
        }),
        ...(challengeId && {
          challengeAttempt: {
            create: {
              challenge: { connect: { id: challengeId } },
              user: { connect: { id: userId } },
            },
          },
        }),
        ...(contestId && {
          contestAttempt: {
            create: { contest: { connect: { id: contestId } }, user: { connect: { id: userId } } },
          },
        }),
        ...(exercise && {
          exerciseAttempt: {
            create: {
              exercise: { connect: { id: exercise.exerciseId } },
              focusKeys: exercise.focusKeys,
              difficultyLevel: exercise.difficultyLevel,
              targetWpm: exercise.targetWpm,
              targetAccuracy: exercise.targetAccuracy,
            },
          },
        }),
      },
      select: { id: true, expiresAt: true },
    });
  },

  findAttemptForSubmission(attemptId: string) {
    return prisma.typingAttempt.findUnique({
      where: { id: attemptId },
      select: {
        id: true,
        userId: true,
        status: true,
        startedAt: true,
        expiresAt: true,
        context: true,
        test: {
          select: { seed: true, setup: true, configKey: true, languageCode: true, mode: true },
        },
        exerciseAttempt: {
          select: {
            difficultyLevel: true,
            targetWpm: true,
            targetAccuracy: true,
            exercise: { select: { id: true, slug: true, lessonId: true } },
          },
        },
        examAttempt: { select: { criteria: true, template: { select: { slug: true } } } },
        challengeAttempt: {
          select: {
            challenge: {
              select: { id: true, period: true, title: true, criteria: true, xpReward: true },
            },
          },
        },
        contestAttempt: { select: { contest: { select: { id: true, code: true, endsAt: true } } } },
      },
    });
  },

  findAttemptOwner(id: string) {
    return prisma.typingAttempt.findUnique({
      where: { id },
      select: { userId: true, status: true },
    });
  },

  countImported(userId: string) {
    return prisma.typingAttempt.count({
      where: { userId, integrityFlags: { has: GUEST_IMPORT_FLAG } },
    });
  },

  async isGuest(userId: string): Promise<boolean> {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { isGuest: true } });
    return user?.isGuest ?? true;
  },

  markAbandoned(attemptId: string) {
    return prisma.typingAttempt.updateMany({
      where: { id: attemptId, status: "IN_PROGRESS" },
      data: { status: "ABANDONED" },
    });
  },

  findPersonalRecord(userId: string, configKey: string) {
    return prisma.personalRecord.findUnique({
      where: { userId_configKey: { userId, configKey } },
      select: { result: { select: { wpm: true, accuracy: true, createdAt: true } } },
    });
  },

  /** Everything a submission writes, atomically. Returns false if the attempt was already completed. */
  async saveCompletedAttempt(data: CompletedAttempt): Promise<SavedAttempt | null> {
    return prisma.$transaction(async (tx) => {
      const { count } = await tx.typingAttempt.updateMany({
        where: { id: data.attemptId, status: "IN_PROGRESS" },
        data: {
          status: "COMPLETED",
          completedAt: data.completedAt,
          integrityStatus: data.integrityStatus,
          integrityFlags: data.integrityFlags,
        },
      });
      if (count === 0) return null; // concurrent or repeated submission

      await tx.typingResult.create({ data: { attemptId: data.attemptId, ...data.result } });
      if (data.exercisePassed !== null) {
        await tx.exerciseAttempt.update({
          where: { attemptId: data.attemptId },
          data: { passed: data.exercisePassed },
        });
      }
      if (data.exam) {
        await tx.examAttempt.update({
          where: { attemptId: data.attemptId },
          data: { passed: data.exam.passed, checks: data.exam.checks },
        });
      }
      const challengeXp = data.challenge ? await judgeChallenge(tx, data, data.challenge) : 0;
      await tx.attemptReplay.create({
        data: {
          attemptId: data.attemptId,
          keystrokes: data.replay.keystrokes,
          retainUntil: data.replay.retainUntil,
        },
      });
      if (data.mistakes.length > 0) {
        await tx.typingError.createMany({
          data: data.mistakes.map((mistake) => ({ attemptId: data.attemptId, ...mistake })),
        });
      }
      // Flagged runs (pasted, scripted) would corrupt the per-key picture.
      if (data.integrityStatus === "VERIFIED")
        await upsertKeyPerformance(tx, data.userId, data.stats);
      if (data.personalRecord) {
        await tx.personalRecord.upsert({
          where: {
            userId_configKey: { userId: data.userId, configKey: data.personalRecord.configKey },
          },
          create: {
            userId: data.userId,
            configKey: data.personalRecord.configKey,
            resultId: data.attemptId,
          },
          update: { resultId: data.attemptId },
        });
      }
      const contest = data.contest ? await recordContestResult(tx, data, data.contest) : null;
      return { challengeXp, contest };
    });
  },

  // --- Sharing -----------------------------------------------------------------------

  findOwnedResult(attemptId: string, userId: string) {
    return prisma.typingResult.findFirst({
      where: { attemptId, attempt: { userId, status: "COMPLETED" } },
      select: {
        attemptId: true,
        sharedAt: true,
        attempt: { select: { integrityStatus: true, integrityFlags: true } },
      },
    });
  },

  setShared(attemptId: string, sharedAt: Date | null) {
    return prisma.typingResult.update({
      where: { attemptId },
      data: { sharedAt },
      select: { sharedAt: true },
    });
  },

  findSharedCard(attemptId: string) {
    return prisma.typingResult.findFirst({
      where: {
        attemptId,
        sharedAt: { not: null },
        // A result flagged later (e.g. on review) stops being public at once.
        attempt: { integrityStatus: "VERIFIED", user: { status: "ACTIVE" } },
      },
      select: {
        attemptId: true,
        wpm: true,
        rawWpm: true,
        accuracy: true,
        consistency: true,
        durationMs: true,
        attempt: {
          select: {
            completedAt: true,
            test: { select: { setup: true } },
            user: {
              select: {
                username: true,
                profile: { select: { displayName: true, avatarUrl: true } },
              },
            },
          },
        },
      },
    });
  },
};
