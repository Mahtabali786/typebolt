import { examInputSchema, lessonExerciseConfigSchema } from "@typinglab/shared";

import type { PrismaClient } from "../../src/generated/prisma/client.js";
import { RETIRED_COURSE_SLUGS, SEED_COURSES } from "./curriculum.js";
import { SEED_EXAMS } from "./exams.js";
import { SEED_PASSAGES } from "./passages.js";

/**
 * Idempotent seed of academy and exam content, upserted by slug. Re-running it restores
 * seeded items to their seeded state but never removes content added by administrators.
 */
export async function seedContent(prisma: PrismaClient): Promise<void> {
  const passageIds = new Map<string, string>();
  for (const passage of SEED_PASSAGES) {
    const data = {
      ...passage,
      attribution: passage.attribution ?? null,
      codeLanguage: passage.codeLanguage ?? null,
    };
    const row = await prisma.typingPassage.upsert({
      where: { slug: passage.slug },
      create: data,
      update: data,
      select: { id: true },
    });
    passageIds.set(passage.slug, row.id);
  }
  const passageId = (slug: string) => {
    const id = passageIds.get(slug);
    if (!id) throw new Error(`Unknown seeded passage "${slug}"`);
    return id;
  };

  for (const [coursePosition, seedCourse] of SEED_COURSES.entries()) {
    const { lessons, ...course } = seedCourse;
    const data = { ...course, position: coursePosition + 1, isPublished: true };
    const { id: courseId } = await prisma.course.upsert({
      where: { slug: course.slug },
      create: data,
      update: data,
      select: { id: true },
    });

    const positions = new Map<number, number>();
    for (const seedLesson of lessons) {
      const { exercises, ...lesson } = seedLesson;
      const position = (positions.get(lesson.unit) ?? 0) + 1;
      positions.set(lesson.unit, position);
      const lessonData = {
        ...lesson,
        kind: lesson.kind ?? "LESSON",
        position,
        newKeys: lesson.newKeys ?? [],
        focusKeys: lesson.focusKeys ?? [],
        targetWpm: lesson.targetWpm ?? null,
        timeLimitSeconds: lesson.timeLimitSeconds ?? null,
        isPublished: true,
      };
      const { id: lessonId } = await prisma.lesson.upsert({
        where: { courseId_slug: { courseId, slug: lesson.slug } },
        create: { ...lessonData, courseId },
        update: lessonData,
        select: { id: true },
      });

      for (const [index, exercise] of exercises.entries()) {
        const slug = `academy-${course.slug}-${lesson.slug}-${index + 1}`;
        const exerciseData = {
          lessonId,
          title: exercise.title,
          description: exercise.description ?? null,
          type: exercise.type,
          languageCode: course.languageCode,
          difficulty: course.level,
          // Validated here so a typo in the curriculum fails the seed, not a lesson.
          config: lessonExerciseConfigSchema.parse(exercise.config),
          passageId: exercise.passage ? passageId(exercise.passage) : null,
          position: index + 1,
          isActive: true,
        };
        await prisma.practiceExercise.upsert({
          where: { slug },
          create: { slug, ...exerciseData },
          update: exerciseData,
        });
      }
    }
  }

  // Replaced courses are hidden, not deleted: their results and progress are kept.
  await prisma.course.updateMany({
    where: { slug: { in: [...RETIRED_COURSE_SLUGS] } },
    data: { isPublished: false },
  });

  for (const [position, seedExam] of SEED_EXAMS.entries()) {
    const { passage, ...exam } = seedExam;
    const data = examInputSchema.parse({
      ...exam,
      passageId: passage ? passageId(passage) : null,
      passageKind: exam.passageKind ?? null,
      position: position + 1,
      isPublished: true,
    });
    await prisma.examTemplate.upsert({ where: { slug: exam.slug }, create: data, update: data });
  }
}
