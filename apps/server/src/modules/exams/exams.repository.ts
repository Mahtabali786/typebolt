import type { ExamsQuery } from "@typinglab/shared";

import type { PassageKind, Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../services/database.js";
import { definedOnly, inFilter } from "../../utils/http/filters.js";

const examSelect = {
  id: true,
  slug: true,
  title: true,
  description: true,
  languageCode: true,
  difficulty: true,
  durationSeconds: true,
  passageId: true,
  passageKind: true,
  minWpm: true,
  speedBasis: true,
  minAccuracy: true,
  maxErrors: true,
  errorMode: true,
  requireCompletion: true,
  allowBackspace: true,
  showLiveStats: true,
  maxAttemptsPerDay: true,
  passage: { select: { kind: true, title: true } },
} satisfies Prisma.ExamTemplateSelect;

export type ExamRow = Prisma.ExamTemplateGetPayload<{ select: typeof examSelect }>;

const attemptItemSelect = {
  attemptId: true,
  passed: true,
  template: { select: { slug: true, title: true } },
  attempt: {
    select: {
      integrityStatus: true,
      startedAt: true,
      completedAt: true,
      result: { select: { wpm: true, accuracy: true } },
    },
  },
} satisfies Prisma.ExamAttemptSelect;

export type ExamAttemptRow = Prisma.ExamAttemptGetPayload<{ select: typeof attemptItemSelect }>;

export const examsRepository = {
  listPublished(query: ExamsQuery) {
    return prisma.examTemplate.findMany({
      where: {
        isPublished: true,
        ...definedOnly({ languageCode: query.language, difficulty: inFilter(query.difficulty) }),
      },
      select: examSelect,
      orderBy: [{ position: "asc" }, { id: "asc" }],
    });
  },

  findPublished(slug: string) {
    return prisma.examTemplate.findFirst({
      where: { slug, isPublished: true },
      select: examSelect,
    });
  },

  countSince(userId: string, templateId: string, since: Date) {
    return prisma.examAttempt.count({
      where: { templateId, attempt: { userId, startedAt: { gte: since } } },
    });
  },

  attempts(userId: string, templateId: string | undefined, take: number) {
    return prisma.examAttempt.findMany({
      where: { ...definedOnly({ templateId }), attempt: { userId } },
      select: attemptItemSelect,
      orderBy: { attempt: { startedAt: "desc" } },
      take,
    });
  },

  findPassage(id: string) {
    return prisma.typingPassage.findFirst({
      where: { id, isActive: true },
      select: { id: true, title: true, content: true },
    });
  },

  /**
   * Ids of the active passages of a kind, preferring those of at least `minLength`
   * characters so a sitting rarely runs out of text before its time limit.
   */
  async passageIds(languageCode: string, kind: PassageKind, minLength: number) {
    const long = await prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM typing_passages
      WHERE language_code = ${languageCode} AND kind = ${kind}::"PassageKind" AND is_active
        AND char_length(content) >= ${minLength}
      ORDER BY id`;
    if (long.length > 0) return long.map((row) => row.id);
    const any = await prisma.typingPassage.findMany({
      where: { languageCode, kind, isActive: true },
      select: { id: true },
      orderBy: { id: "asc" },
    });
    return any.map((row) => row.id);
  },

  findReport(attemptId: string) {
    return prisma.examAttempt.findUnique({
      where: { attemptId },
      select: {
        criteria: true,
        passed: true,
        checks: true,
        template: { select: { slug: true, title: true, description: true } },
        attempt: {
          select: {
            userId: true,
            status: true,
            integrityStatus: true,
            integrityFlags: true,
            startedAt: true,
            completedAt: true,
            test: {
              select: {
                content: true,
                passage: { select: { title: true, kind: true, attribution: true } },
              },
            },
            result: {
              select: {
                wpm: true,
                rawWpm: true,
                accuracy: true,
                consistency: true,
                correctChars: true,
                incorrectChars: true,
                extraChars: true,
                missedChars: true,
                durationMs: true,
                speedSamples: true,
                keyStats: true,
              },
            },
            errors: {
              select: { expectedWord: true, typedWord: true },
              orderBy: { wordIndex: "asc" },
              take: 20,
            },
          },
        },
      },
    });
  },
};
