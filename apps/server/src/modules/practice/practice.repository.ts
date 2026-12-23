import {
  PRACTICE_MODE_INFO,
  practiceExerciseSlug,
  type ExercisesQuery,
  type PracticeMode,
} from "@typinglab/shared";

import { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../services/database.js";
import { definedOnly, inFilter } from "../../utils/http/filters.js";
import { toOrderBy, toSkipTake } from "../../utils/http/pagination.js";

export const practiceRepository = {
  /** Active stand-alone exercises (lesson exercises are reached through the Academy). */
  listExercises(query: ExercisesQuery) {
    const where: Prisma.PracticeExerciseWhereInput = {
      isActive: true,
      lessonId: null,
      ...definedOnly({
        type: inFilter(query.type),
        difficulty: inFilter(query.difficulty),
        languageCode: query.language,
      }),
    };
    return prisma.$transaction([
      prisma.practiceExercise.findMany({
        where,
        select: {
          id: true,
          slug: true,
          type: true,
          title: true,
          description: true,
          languageCode: true,
          difficulty: true,
        },
        orderBy: toOrderBy<
          ExercisesQuery["sort"]["field"],
          Prisma.PracticeExerciseOrderByWithRelationInput
        >(
          query.sort,
          {
            title: (direction) => ({ title: direction }),
            createdAt: (direction) => ({ createdAt: direction }),
          },
          (direction) => ({ id: direction }),
        ),
        ...toSkipTake(query),
      }),
      prisma.practiceExercise.count({ where }),
    ]);
  },

  /** The built-in exercise row behind a practice mode, created on first use. */
  async ensureBuiltInExercise(mode: PracticeMode, language: string): Promise<string> {
    const info = PRACTICE_MODE_INFO[mode];
    const exercise = await prisma.practiceExercise.upsert({
      where: { slug: practiceExerciseSlug(mode, language) },
      update: {},
      create: {
        slug: practiceExerciseSlug(mode, language),
        type: info.exerciseType,
        title: info.title,
        description: info.description,
        languageCode: language,
        // The text is generated per user; the row only records the generator.
        config: { version: 1, generator: mode },
      },
      select: { id: true },
    });
    return exercise.id;
  },

  /** A user's most recent verified regular tests, newest first. */
  async recentTests(userId: string, limit: number) {
    const attempts = await prisma.typingAttempt.findMany({
      where: { userId, context: "TEST", status: "COMPLETED", integrityStatus: "VERIFIED" },
      orderBy: { completedAt: "desc" },
      take: limit,
      select: {
        result: { select: { wpm: true, accuracy: true, consistency: true, durationMs: true } },
      },
    });
    return attempts.flatMap((attempt) => (attempt.result ? [attempt.result] : []));
  },

  /**
   * Submitted, verified drills since a date, newest first (bounded). Flagged drills are
   * ignored: they neither count as a pass nor as a failure towards the level.
   */
  drills(userId: string, since: Date, limit = 500) {
    return prisma.exerciseAttempt.findMany({
      where: {
        passed: { not: null },
        attempt: { userId, integrityStatus: "VERIFIED", completedAt: { gte: since } },
      },
      orderBy: { attempt: { completedAt: "desc" } },
      take: limit,
      select: {
        difficultyLevel: true,
        passed: true,
        focusKeys: true,
        exercise: { select: { slug: true } },
        attempt: { select: { completedAt: true, result: { select: { accuracy: true } } } },
      },
    });
  },

  /** The language of the user's latest regular test, or null without one. */
  async latestLanguage(userId: string): Promise<string | null> {
    const attempt = await prisma.typingAttempt.findFirst({
      where: { userId, context: "TEST", status: "COMPLETED", integrityStatus: "VERIFIED" },
      orderBy: { completedAt: "desc" },
      select: { test: { select: { languageCode: true } } },
    });
    return attempt?.test.languageCode ?? null;
  },

  /** Verified results with their per-key statistics, newest first (bounded). */
  keyRuns(
    userId: string,
    context: "TEST" | "PRACTICE",
    language: string,
    since: Date,
    limit: number,
  ) {
    return prisma.typingAttempt.findMany({
      where: {
        userId,
        context,
        status: "COMPLETED",
        integrityStatus: "VERIFIED",
        completedAt: { gte: since },
        test: { languageCode: language },
      },
      orderBy: { completedAt: "desc" },
      take: limit,
      select: {
        completedAt: true,
        test: { select: { setup: true } },
        result: { select: { wpm: true, accuracy: true, keyStats: true } },
        exerciseAttempt: {
          select: {
            difficultyLevel: true,
            passed: true,
            focusKeys: true,
            exercise: { select: { slug: true } },
          },
        },
      },
    });
  },

  /** Regular verified tests in the 30 days before a date against those since. */
  async comparison(userId: string, split: Date) {
    const from = new Date(split.getTime() - 30 * 86_400_000);
    const [row] = await prisma.$queryRaw<
      {
        before_tests: number;
        before_wpm: number | null;
        before_accuracy: number | null;
        after_tests: number;
        after_wpm: number | null;
        after_accuracy: number | null;
      }[]
    >`
      SELECT count(*) FILTER (WHERE a.completed_at < ${split})::int AS before_tests,
             avg(r.wpm) FILTER (WHERE a.completed_at < ${split}) AS before_wpm,
             avg(r.accuracy) FILTER (WHERE a.completed_at < ${split}) AS before_accuracy,
             count(*) FILTER (WHERE a.completed_at >= ${split})::int AS after_tests,
             avg(r.wpm) FILTER (WHERE a.completed_at >= ${split}) AS after_wpm,
             avg(r.accuracy) FILTER (WHERE a.completed_at >= ${split}) AS after_accuracy
      FROM typing_attempts a
      JOIN typing_results r ON r.attempt_id = a.id
      WHERE a.user_id = ${userId}::uuid
        AND a.context = 'TEST'
        AND a.status = 'COMPLETED'
        AND a.integrity_status = 'VERIFIED'
        AND a.completed_at >= ${from}`;
    return row;
  },

  /**
   * Accuracy of the given keys before and after a day, from the daily aggregate. Custom-text
   * statistics are excluded, which leaves out the drills themselves: a key drilled in
   * isolation is easier than the same key in ordinary text.
   */
  keyComparison(userId: string, keys: string[], split: Date) {
    if (keys.length === 0) return Promise.resolve([]);
    const splitDay = split.toISOString().slice(0, 10);
    const fromDay = new Date(split.getTime() - 30 * 86_400_000).toISOString().slice(0, 10);
    return prisma.$queryRaw<
      {
        key: string;
        before_presses: number;
        before_errors: number;
        after_presses: number;
        after_errors: number;
      }[]
    >`
      SELECT lower(sequence) AS key,
             coalesce(sum(presses) FILTER (WHERE day < ${splitDay}::date), 0)::int AS before_presses,
             coalesce(sum(errors) FILTER (WHERE day < ${splitDay}::date), 0)::int AS before_errors,
             coalesce(sum(presses) FILTER (WHERE day >= ${splitDay}::date), 0)::int AS after_presses,
             coalesce(sum(errors) FILTER (WHERE day >= ${splitDay}::date), 0)::int AS after_errors
      FROM key_performance
      WHERE user_id = ${userId}::uuid
        AND kind = 'KEY'
        AND mode <> 'CUSTOM'
        AND day >= ${fromDay}::date
        AND lower(sequence) IN (${Prisma.join(keys)})
      GROUP BY 1`;
  },
};
