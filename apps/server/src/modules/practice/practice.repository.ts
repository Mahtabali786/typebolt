import type { ExercisesQuery } from "@typinglab/shared";

import type { Prisma } from "../../generated/prisma/client.js";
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
};
