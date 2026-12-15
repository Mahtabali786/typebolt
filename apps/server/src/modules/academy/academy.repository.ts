import type { CoursesQuery } from "@typinglab/shared";

import type { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../services/database.js";
import { definedOnly, inFilter } from "../../utils/http/filters.js";

const lessonOutline = {
  id: true,
  slug: true,
  unit: true,
  position: true,
  kind: true,
  title: true,
  description: true,
  newKeys: true,
  targetWpm: true,
  targetAccuracy: true,
  _count: { select: { exercises: { where: { isActive: true } } } },
} satisfies Prisma.LessonSelect;

const courseWithLessons = {
  lessons: {
    where: { isPublished: true },
    orderBy: [{ unit: "asc" }, { position: "asc" }],
    select: lessonOutline,
  },
} satisfies Prisma.CourseInclude;

export type CourseWithLessons = Prisma.CourseGetPayload<{ include: typeof courseWithLessons }>;

export const academyRepository = {
  listPublishedCourses(query: CoursesQuery) {
    return prisma.course.findMany({
      where: {
        isPublished: true,
        ...definedOnly({
          languageCode: query.language,
          category: inFilter(query.category),
          level: inFilter(query.level),
        }),
      },
      include: courseWithLessons,
      orderBy: [{ position: "asc" }, { id: "asc" }],
    });
  },

  findPublishedCourse(slug: string) {
    return prisma.course.findFirst({
      where: { slug, isPublished: true },
      include: courseWithLessons,
    });
  },

  findPublishedLesson(courseSlug: string, lessonSlug: string) {
    return prisma.lesson.findFirst({
      where: {
        slug: lessonSlug,
        isPublished: true,
        course: { slug: courseSlug, isPublished: true },
      },
      select: {
        ...lessonOutline,
        instructions: true,
        tips: true,
        focusKeys: true,
        exercises: {
          where: { isActive: true },
          orderBy: [{ position: "asc" }, { id: "asc" }],
          select: {
            id: true,
            position: true,
            type: true,
            title: true,
            description: true,
            config: true,
          },
        },
      },
    });
  },

  /** The user's progress on the given lessons. */
  async progress(userId: string, lessonIds: readonly string[]) {
    const rows = await prisma.lessonProgress.findMany({
      where: { userId, lessonId: { in: [...lessonIds] } },
      select: { lessonId: true, status: true },
    });
    return new Map(rows.map((row) => [row.lessonId, row.status]));
  },

  /** Verified, completed runs of the given exercises with their results. */
  runs(userId: string, exerciseIds: readonly string[]) {
    return prisma.exerciseAttempt.findMany({
      where: {
        exerciseId: { in: [...exerciseIds] },
        attempt: { userId, status: "COMPLETED", integrityStatus: "VERIFIED" },
      },
      select: {
        exerciseId: true,
        passed: true,
        attempt: { select: { result: { select: { wpm: true, accuracy: true } } } },
      },
    });
  },

  findExerciseToStart(exerciseId: string) {
    return prisma.practiceExercise.findFirst({
      where: {
        id: exerciseId,
        isActive: true,
        lesson: { isPublished: true, course: { isPublished: true } },
      },
      select: {
        id: true,
        title: true,
        config: true,
        passageId: true,
        passage: { select: { content: true } },
        lesson: {
          select: {
            id: true,
            focusKeys: true,
            targetWpm: true,
            targetAccuracy: true,
            timeLimitSeconds: true,
            course: { select: { slug: true, languageCode: true } },
          },
        },
      },
    });
  },

  /** The user's verified, completed lesson runs in a course, newest first. */
  courseRuns(userId: string, courseSlug: string, take: number) {
    return prisma.exerciseAttempt.findMany({
      where: {
        exercise: { lesson: { course: { slug: courseSlug } } },
        attempt: {
          userId,
          status: "COMPLETED",
          integrityStatus: "VERIFIED",
          result: { isNot: null },
        },
      },
      orderBy: { attempt: { startedAt: "desc" } },
      take,
      select: {
        passed: true,
        exercise: { select: { position: true, lesson: { select: { slug: true } } } },
        attempt: {
          select: {
            result: { select: { wpm: true, accuracy: true, keyStats: true, createdAt: true } },
          },
        },
      },
    });
  },

  findWordSetWords(slug: string) {
    return prisma.wordSet.findFirst({ where: { slug, isActive: true }, select: { words: true } });
  },
};
