import type { AdminReport, AdminReportQuery, ResolveReportRequest } from "@typinglab/shared";

import type { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../services/database.js";
import type { AuthContext } from "../../types/auth.js";
import { HttpError } from "../../utils/http-error.js";
import { toPage, toSkipTake } from "../../utils/http/pagination.js";
import type { Page } from "../../utils/http/response.js";
import { audit } from "./admin.audit.js";

/**
 * The report queue (docs/ADMIN.md §4.2). Reports are shown with a summary of what was
 * reported (public facts only: a username, a result's speed and integrity status, a race's
 * type and date). Resolving one can also invalidate a reported result.
 */

const actor = { select: { id: true, username: true } } as const;
const reportInclude = {
  reporter: actor,
  resolvedBy: actor,
  subject: { select: { id: true, username: true, status: true } },
} satisfies Prisma.ReportedContentInclude;

type ReportRow = Prisma.ReportedContentGetPayload<{ include: typeof reportInclude }>;

const STATUS_FILTER: Record<AdminReportQuery["status"], Prisma.ReportedContentWhereInput> = {
  active: { status: { in: ["OPEN", "REVIEWING"] } },
  all: {},
  OPEN: { status: "OPEN" },
  REVIEWING: { status: "REVIEWING" },
  RESOLVED: { status: "RESOLVED" },
  DISMISSED: { status: "DISMISSED" },
};

export async function listReports(query: AdminReportQuery): Promise<Page<AdminReport>> {
  const where: Prisma.ReportedContentWhereInput = {
    ...STATUS_FILTER[query.status],
    ...(query.reason && { reason: query.reason }),
    ...(query.targetType && { targetType: query.targetType }),
  };
  const [rows, total] = await Promise.all([
    prisma.reportedContent.findMany({
      where,
      include: reportInclude,
      orderBy: [{ createdAt: query.sort.direction }, { id: query.sort.direction }],
      ...toSkipTake(query),
    }),
    prisma.reportedContent.count({ where }),
  ]);
  return toPage(await describe(rows), total, query);
}

/** Loads what each report points at in two batched queries, plus related-report counts. */
async function describe(rows: ReportRow[]): Promise<AdminReport[]> {
  const ids = (type: string) => rows.filter((r) => r.targetType === type).map((r) => r.targetId);
  const [attempts, competitions, related] = await Promise.all([
    prisma.typingAttempt.findMany({
      where: { id: { in: ids("ATTEMPT") } },
      select: {
        id: true,
        status: true,
        integrityStatus: true,
        integrityFlags: true,
        result: { select: { wpm: true, accuracy: true } },
      },
    }),
    prisma.competition.findMany({
      where: { id: { in: ids("COMPETITION") } },
      select: { id: true, type: true, status: true, endedAt: true, createdAt: true },
    }),
    prisma.reportedContent.groupBy({
      by: ["targetType", "targetId"],
      where: { targetId: { in: rows.map((row) => row.targetId) } },
      _count: { _all: true },
    }),
  ]);
  const attemptOf = new Map(attempts.map((attempt) => [attempt.id, attempt]));
  const competitionOf = new Map(competitions.map((race) => [race.id, race]));
  const relatedOf = new Map(
    related.map((group) => [`${group.targetType}:${group.targetId}`, group._count._all]),
  );

  return rows.map((row) => {
    const attempt = row.targetType === "ATTEMPT" ? attemptOf.get(row.targetId) : undefined;
    const race = row.targetType === "COMPETITION" ? competitionOf.get(row.targetId) : undefined;
    const user = row.subject;
    let label: string;
    let exists = true;
    if (row.targetType === "USER") {
      label = user ? `@${user.username}` : "Deleted user";
      exists = user !== null;
    } else if (row.targetType === "ATTEMPT") {
      exists = attempt !== undefined;
      label = attempt?.result
        ? `${attempt.result.wpm.toFixed(1)} wpm · ${attempt.result.accuracy.toFixed(1)}%`
        : "Result no longer exists";
    } else if (row.targetType === "COMPETITION") {
      exists = race !== undefined;
      label = race
        ? `${race.type.toLowerCase()} race · ${(race.endedAt ?? race.createdAt).toISOString().slice(0, 10)}`
        : "Race no longer exists";
    } else {
      label = "Passage";
    }
    return {
      id: row.id,
      reason: row.reason,
      status: row.status,
      details: row.details,
      reporter: row.reporter,
      target: {
        type: row.targetType,
        id: row.targetId,
        label,
        user,
        attempt: attempt
          ? {
              wpm: attempt.result?.wpm ?? null,
              accuracy: attempt.result?.accuracy ?? null,
              integrityStatus: attempt.integrityStatus,
              status: attempt.status,
              integrityFlags: attempt.integrityFlags,
            }
          : null,
        exists,
      },
      resolvedBy: row.resolvedBy,
      resolvedAt: row.resolvedAt?.toISOString() ?? null,
      resolutionNote: row.resolutionNote,
      relatedReports: Math.max(0, (relatedOf.get(`${row.targetType}:${row.targetId}`) ?? 1) - 1),
      createdAt: row.createdAt.toISOString(),
    };
  });
}

/**
 * Stops a result counting: the attempt becomes INVALIDATED (so it leaves leaderboards,
 * statistics and achievement checks) and, if it was a personal record, the record moves to
 * the user's next-best valid result for that test setup, or is removed.
 */
async function invalidateAttempt(tx: Prisma.TransactionClient, attemptId: string) {
  const attempt = await tx.typingAttempt.findUnique({
    where: { id: attemptId },
    select: {
      userId: true,
      status: true,
      integrityFlags: true,
      test: { select: { configKey: true } },
    },
  });
  if (!attempt) throw HttpError.notFound("Result");
  if (attempt.status === "INVALIDATED") return false;
  await tx.typingAttempt.update({
    where: { id: attemptId },
    data: {
      status: "INVALIDATED",
      integrityFlags: [...new Set([...attempt.integrityFlags, "MODERATOR_INVALIDATED"])],
    },
  });
  const record = await tx.personalRecord.findUnique({ where: { resultId: attemptId } });
  if (record) {
    const next = await tx.typingResult.findFirst({
      where: {
        attemptId: { not: attemptId },
        attempt: {
          userId: attempt.userId,
          status: "COMPLETED",
          integrityStatus: "VERIFIED",
          test: { configKey: record.configKey },
        },
      },
      orderBy: [{ wpm: "desc" }, { createdAt: "asc" }],
      select: { attemptId: true },
    });
    if (next) {
      await tx.personalRecord.update({
        where: { id: record.id },
        data: { resultId: next.attemptId },
      });
    } else {
      await tx.personalRecord.delete({ where: { id: record.id } });
    }
  }
  return true;
}

export async function resolveReport(
  staff: AuthContext,
  id: string,
  input: ResolveReportRequest,
): Promise<AdminReport> {
  const report = await prisma.reportedContent.findUnique({ where: { id } });
  if (!report) throw HttpError.notFound("Report");
  const invalidate = input.invalidateResult === true;
  if (invalidate && report.targetType !== "ATTEMPT") {
    throw new HttpError("BAD_REQUEST", "Only result reports can invalidate a result");
  }
  if (invalidate && input.status !== "RESOLVED") {
    throw new HttpError("BAD_REQUEST", "Invalidating a result resolves the report");
  }
  const closing = input.status === "RESOLVED" || input.status === "DISMISSED";
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    await tx.reportedContent.update({
      where: { id },
      data: {
        status: input.status,
        resolutionNote: input.note ?? null,
        resolvedById: closing ? staff.userId : null,
        resolvedAt: closing ? now : null,
      },
    });
    await audit(tx, {
      actorId: staff.userId,
      action: `report.${input.status.toLowerCase()}`,
      targetType: "report",
      targetId: id,
      metadata: {
        from: report.status,
        reason: report.reason,
        target: { type: report.targetType, id: report.targetId },
        ...(input.note && { note: input.note }),
      },
    });
    if (invalidate && (await invalidateAttempt(tx, report.targetId))) {
      await audit(tx, {
        actorId: staff.userId,
        action: "attempt.invalidate",
        targetType: "attempt",
        targetId: report.targetId,
        metadata: { report: id },
      });
    }
  });

  const [row] = await describe([
    await prisma.reportedContent.findUniqueOrThrow({ where: { id }, include: reportInclude }),
  ]);
  if (!row) throw HttpError.notFound("Report");
  return row;
}
