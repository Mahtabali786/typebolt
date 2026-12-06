import type { CoursesQuery } from "@typinglab/shared";

import type { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../services/database.js";
import { definedOnly, inFilter } from "../../utils/http/filters.js";

const publishedLessonCount = {
  _count: { select: { lessons: { where: { isPublished: true } } } },
} satisfies Prisma.CourseInclude;

export type CourseWithCount = Prisma.CourseGetPayload<{ include: typeof publishedLessonCount }>;

export const lessonsRepository = {
  listPublishedCourses(query: CoursesQuery) {
    return prisma.course.findMany({
      where: {
        isPublished: true,
        ...definedOnly({ languageCode: query.language, category: inFilter(query.category) }),
      },
      include: publishedLessonCount,
      orderBy: [{ position: "asc" }, { id: "asc" }],
    });
  },

  findPublishedCourseBySlug(slug: string) {
    return prisma.course.findFirst({
      where: { slug, isPublished: true },
      include: {
        ...publishedLessonCount,
        lessons: {
          where: { isPublished: true },
          orderBy: [{ unit: "asc" }, { position: "asc" }],
          select: {
            id: true,
            slug: true,
            unit: true,
            position: true,
            kind: true,
            title: true,
            newKeys: true,
            targetWpm: true,
            targetAccuracy: true,
          },
        },
      },
    });
  },
};
