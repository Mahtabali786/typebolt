import {
  lessonExerciseConfigSchema,
  lessonInputSchema,
  type AdminLesson,
  type ContentListQuery,
  type LessonInput,
} from "@typinglab/shared";

import type { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../services/database.js";
import { HttpError } from "../../utils/http-error.js";
import { toPage, toSkipTake } from "../../utils/http/pagination.js";
import type { Page } from "../../utils/http/response.js";
import { mergePatch, searchFilter, writeContent } from "./content.write.js";

/** Admin CRUD for lessons; a lesson is edited together with its ordered exercises. */

type Tx = Prisma.TransactionClient;

const lessonInclude = {
  exercises: { orderBy: [{ position: "asc" }, { id: "asc" }] },
} satisfies Prisma.LessonInclude;
type LessonRow = Prisma.LessonGetPayload<{ include: typeof lessonInclude }>;

function toLesson(row: LessonRow): AdminLesson {
  return {
    id: row.id,
    courseId: row.courseId,
    slug: row.slug,
    unit: row.unit,
    position: row.position,
    kind: row.kind,
    title: row.title,
    description: row.description,
    instructions: row.instructions,
    tips: row.tips,
    newKeys: row.newKeys,
    focusKeys: row.focusKeys,
    targetWpm: row.targetWpm,
    targetAccuracy: row.targetAccuracy,
    timeLimitSeconds: row.timeLimitSeconds,
    isPublished: row.isPublished,
    exercises: row.exercises.map((exercise) => ({
      id: exercise.id,
      title: exercise.title,
      description: exercise.description,
      type: exercise.type,
      difficulty: exercise.difficulty,
      passageId: exercise.passageId,
      // Validated on write; a legacy row falls back to a harmless placeholder for editing.
      config: lessonExerciseConfigSchema
        .catch({
          source: "text",
          text: "fix this exercise",
          stopOnError: false,
          noBackspace: false,
          timeLimitSeconds: 0,
        })
        .parse(exercise.config),
      position: exercise.position ?? 0,
      isActive: exercise.isActive,
    })),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listLessons(query: ContentListQuery): Promise<Page<AdminLesson>> {
  const where = {
    ...(query.courseId && { courseId: query.courseId }),
    ...searchFilter(query.q, ["title", "slug"]),
  };
  const [rows, total] = await Promise.all([
    prisma.lesson.findMany({
      where,
      include: lessonInclude,
      orderBy: [{ courseId: "asc" }, { unit: "asc" }, { position: "asc" }],
      ...toSkipTake(query),
    }),
    prisma.lesson.count({ where }),
  ]);
  return toPage(rows.map(toLesson), total, query);
}

export async function getLesson(id: string): Promise<AdminLesson> {
  const row = await prisma.lesson.findUnique({ where: { id }, include: lessonInclude });
  if (!row) throw HttpError.notFound("Lesson");
  return toLesson(row);
}

/**
 * Makes the lesson's exercises match the input order: updates listed exercises, creates new
 * ones and removes the rest. Removed exercises with attempts are deactivated instead of
 * deleted, so past results keep their exercise.
 */
async function syncExercises(tx: Tx, lessonId: string, input: LessonInput) {
  const course = await tx.course.findUniqueOrThrow({
    where: { id: input.courseId },
    select: { languageCode: true },
  });
  const existing = await tx.practiceExercise.findMany({
    where: { lessonId },
    select: { id: true, _count: { select: { attempts: true } } },
  });
  const known = new Set(existing.map((exercise) => exercise.id));
  const kept = new Set<string>();

  for (const [index, exercise] of input.exercises.entries()) {
    const { id, config, ...fields } = exercise;
    const data = {
      ...fields,
      config,
      languageCode: course.languageCode,
      position: index + 1,
      isActive: true,
    };
    if (id) {
      if (!known.has(id)) {
        throw new HttpError("VALIDATION_FAILED", "An exercise belongs to another lesson");
      }
      kept.add(id);
      await tx.practiceExercise.update({ where: { id }, data });
    } else {
      await tx.practiceExercise.create({ data: { ...data, lessonId } });
    }
  }

  for (const exercise of existing) {
    if (kept.has(exercise.id)) continue;
    if (exercise._count.attempts > 0) {
      await tx.practiceExercise.update({
        where: { id: exercise.id },
        data: { isActive: false, position: null },
      });
    } else {
      await tx.practiceExercise.delete({ where: { id: exercise.id } });
    }
  }
}

function lessonData(input: LessonInput) {
  const { exercises: _exercises, ...lesson } = input;
  return lesson;
}

export function createLesson(actorId: string, input: LessonInput) {
  return writeContent(actorId, "lessons", "create", async (tx) => {
    const { id } = await tx.lesson.create({ data: lessonData(input), select: { id: true } });
    await syncExercises(tx, id, input);
    const row = await tx.lesson.findUniqueOrThrow({ where: { id }, include: lessonInclude });
    return { value: toLesson(row), target: { id, label: row.slug } };
  });
}

export async function updateLesson(actorId: string, id: string, patch: Record<string, unknown>) {
  const current = await getLesson(id);
  const { id: _id, updatedAt: _updated, exercises, ...stored } = current;
  const input = mergePatch(
    lessonInputSchema,
    {
      ...stored,
      // Exercises removed earlier (inactive) are not part of the editable list.
      exercises: exercises
        .filter((exercise) => exercise.isActive)
        .map(({ position: _position, isActive: _active, ...exercise }) => exercise),
    },
    patch,
  );
  return writeContent(actorId, "lessons", "update", async (tx) => {
    await tx.lesson.update({ where: { id }, data: lessonData(input) });
    if (patch.exercises !== undefined) await syncExercises(tx, id, input);
    const row = await tx.lesson.findUniqueOrThrow({ where: { id }, include: lessonInclude });
    return { value: toLesson(row), target: { id, label: row.slug } };
  });
}

/** Refused while any of the lesson's exercises has attempts (results keep their exercise). */
export function deleteLesson(actorId: string, id: string) {
  return writeContent(actorId, "lessons", "delete", async (tx) => {
    const row = await tx.lesson.delete({ where: { id } });
    return { value: undefined, target: { id, label: row.slug } };
  });
}
