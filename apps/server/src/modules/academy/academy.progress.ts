import type { LessonStatus } from "@typinglab/shared";

import { prisma } from "../../services/database.js";

/**
 * Lesson progress. Kept apart from the academy service (it depends only on the database)
 * so the test submission path can record outcomes without an import cycle.
 */

export interface LessonAttempt {
  userId: string;
  lessonId: string;
  attemptId: string;
  wpm: number;
  passed: boolean;
  now: Date;
}

/**
 * Records a submitted lesson exercise. A lesson is completed once every active exercise
 * has a verified pass; completion is never undone. The fastest passing run is kept as
 * the lesson's best result.
 */
export async function recordLessonAttempt(
  input: LessonAttempt,
): Promise<{ lessonCompleted: boolean; status: LessonStatus }> {
  const { userId, lessonId } = input;
  return prisma.$transaction(async (tx) => {
    const [existing, exercises] = await Promise.all([
      tx.lessonProgress.findUnique({
        where: { userId_lessonId: { userId, lessonId } },
        select: { status: true, bestResult: { select: { wpm: true } } },
      }),
      tx.practiceExercise.findMany({ where: { lessonId, isActive: true }, select: { id: true } }),
    ]);
    const passedExercises = await tx.exerciseAttempt.findMany({
      where: {
        exerciseId: { in: exercises.map((exercise) => exercise.id) },
        passed: true,
        attempt: { userId, integrityStatus: "VERIFIED" },
      },
      distinct: ["exerciseId"],
      select: { exerciseId: true },
    });

    const wasCompleted = existing?.status === "COMPLETED";
    const allPassed = exercises.length > 0 && passedExercises.length === exercises.length;
    const completed = wasCompleted || allPassed;
    const isBest = input.passed && (!existing?.bestResult || input.wpm > existing.bestResult.wpm);

    const data = {
      status: completed ? ("COMPLETED" as const) : ("IN_PROGRESS" as const),
      ...(completed && !wasCompleted && { completedAt: input.now }),
      ...(isBest && { bestResultId: input.attemptId }),
    };
    await tx.lessonProgress.upsert({
      where: { userId_lessonId: { userId, lessonId } },
      create: { userId, lessonId, startedAt: input.now, ...data },
      update: data,
    });
    return { lessonCompleted: completed && !wasCompleted, status: data.status };
  });
}

/** Marks a lesson as started (idempotent; never changes a completed lesson). */
export async function markLessonStarted(userId: string, lessonId: string, now: Date) {
  await prisma.lessonProgress.upsert({
    where: { userId_lessonId: { userId, lessonId } },
    create: { userId, lessonId, startedAt: now },
    update: {},
  });
}

/**
 * Lesson states along a course in order: a lesson unlocks when the one before it is
 * completed. Lessons already started stay open even if earlier content changes.
 */
export function lessonStatuses(
  lessonIds: readonly string[],
  progress: ReadonlyMap<string, "IN_PROGRESS" | "COMPLETED"> | null,
): LessonStatus[] {
  if (!progress) return lessonIds.map(() => "AVAILABLE");
  return lessonIds.map((id, index) => {
    const own = progress.get(id);
    if (own) return own;
    const previous = index === 0 ? "COMPLETED" : progress.get(lessonIds[index - 1] ?? "");
    return previous === "COMPLETED" ? "AVAILABLE" : "LOCKED";
  });
}
