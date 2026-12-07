import type { CoachAdvice, CoachSummary } from "@typinglab/shared";

import { prisma } from "../../services/database.js";

export interface NewCoachReport {
  userId: string;
  source: "AI" | "RULES";
  provider: string | null;
  model: string | null;
  summaryHash: string;
  summary: CoachSummary;
  advice: CoachAdvice;
  inputTokens: number | null;
  outputTokens: number | null;
}

const reportSelect = {
  source: true,
  summaryHash: true,
  summary: true,
  advice: true,
  createdAt: true,
} as const;

export const coachRepository = {
  latest(userId: string) {
    return prisma.coachReport.findFirst({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: reportSelect,
    });
  },

  /** The latest AI report, which is reused while the data behind it is unchanged. */
  latestAi(userId: string) {
    return prisma.coachReport.findFirst({
      where: { userId, source: "AI" },
      orderBy: { createdAt: "desc" },
      select: reportSelect,
    });
  },

  countAiSince(userId: string, since: Date) {
    return prisma.coachReport.count({
      where: { userId, source: "AI", createdAt: { gte: since } },
    });
  },

  create(report: NewCoachReport) {
    return prisma.coachReport.create({
      data: {
        ...report,
        summary: report.summary,
        advice: report.advice,
      },
      select: reportSelect,
    });
  },
};
