import {
  type challengeInputSchema,
  type challengePatchSchema,
  type AdminChallenge,
  type AdminChallengeQuery,
} from "@typinglab/shared";
import type { z } from "zod";

import { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../services/database.js";
import type { AuthContext } from "../../types/auth.js";
import { HttpError } from "../../utils/http-error.js";
import { toPage, toSkipTake } from "../../utils/http/pagination.js";
import type { Page } from "../../utils/http/response.js";
import { audit } from "./admin.audit.js";

/**
 * Daily and weekly challenge management (docs/ADMIN.md §4.5). One challenge per period
 * and start date (a database constraint). Once anyone has attempted a challenge its test
 * can't change and it can't be deleted: verdicts and history must stay meaningful.
 */

type Row = Prisma.DailyChallengeGetPayload<{ include: { _count: { select: { attempts: true } } } }>;

const day = (date: Date) => date.toISOString().slice(0, 10);
const today = () => day(new Date());

async function passedCounts(ids: string[]): Promise<Map<string, number>> {
  const groups = await prisma.challengeAttempt.groupBy({
    by: ["challengeId"],
    where: { challengeId: { in: ids }, passed: true },
    _count: { _all: true },
  });
  return new Map(groups.map((group) => [group.challengeId, group._count._all]));
}

function toChallenge(row: Row, passed: number): AdminChallenge {
  return {
    id: row.id,
    period: row.period,
    startsOn: day(row.startsOn),
    title: row.title,
    description: row.description,
    languageCode: row.languageCode,
    setup: row.testConfig,
    criteria: row.criteria,
    xpReward: row.xpReward,
    attempts: row._count.attempts,
    passed,
  };
}

const withCount = { _count: { select: { attempts: true } } } as const;

export async function listChallenges(query: AdminChallengeQuery): Promise<Page<AdminChallenge>> {
  const now = new Date(`${today()}T00:00:00Z`);
  const where: Prisma.DailyChallengeWhereInput = {
    ...(query.period && { period: query.period }),
    ...(query.when === "upcoming" && { startsOn: { gte: now } }),
    ...(query.when === "past" && { startsOn: { lt: now } }),
  };
  const [rows, total] = await Promise.all([
    prisma.dailyChallenge.findMany({
      where,
      include: withCount,
      orderBy: [{ startsOn: query.when === "past" ? "desc" : "asc" }, { period: "asc" }],
      ...toSkipTake(query),
    }),
    prisma.dailyChallenge.count({ where }),
  ]);
  const passed = await passedCounts(rows.map((row) => row.id));
  return toPage(
    rows.map((row) => toChallenge(row, passed.get(row.id) ?? 0)),
    total,
    query,
  );
}

async function findChallenge(id: string): Promise<AdminChallenge> {
  const row = await prisma.dailyChallenge.findUnique({ where: { id }, include: withCount });
  if (!row) throw HttpError.notFound("Challenge");
  return toChallenge(row, (await passedCounts([id])).get(id) ?? 0);
}

function assertStartsOn(period: string, startsOn: string) {
  if (period === "WEEKLY" && new Date(`${startsOn}T00:00:00Z`).getUTCDay() !== 1) {
    throw new HttpError("VALIDATION_FAILED", "A weekly challenge starts on a Monday", [
      { path: "body.startsOn", message: "Pick a Monday" },
    ]);
  }
}

function toClientError(error: unknown): unknown {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return error;
  if (error.code === "P2002") {
    return new HttpError("CONFLICT", "There is already a challenge for that day or week");
  }
  if (error.code === "P2003") {
    return new HttpError("VALIDATION_FAILED", "Unknown language", [
      { path: "body.languageCode", message: "Unknown language" },
    ]);
  }
  return error;
}

export async function createChallenge(
  staff: AuthContext,
  input: z.output<typeof challengeInputSchema>,
): Promise<AdminChallenge> {
  assertStartsOn(input.period, input.startsOn);
  try {
    const id = await prisma.$transaction(async (tx) => {
      const row = await tx.dailyChallenge.create({
        data: {
          period: input.period,
          startsOn: new Date(`${input.startsOn}T00:00:00Z`),
          title: input.title,
          description: input.description,
          languageCode: input.languageCode,
          testConfig: input.setup,
          criteria: input.criteria,
          xpReward: input.xpReward,
        },
      });
      await audit(tx, {
        actorId: staff.userId,
        action: "challenge.create",
        targetType: "challenge",
        targetId: row.id,
        metadata: { period: input.period, startsOn: input.startsOn, title: input.title },
      });
      return row.id;
    });
    return await findChallenge(id);
  } catch (error) {
    throw toClientError(error);
  }
}

export async function updateChallenge(
  staff: AuthContext,
  id: string,
  patch: z.output<typeof challengePatchSchema>,
): Promise<AdminChallenge> {
  const current = await findChallenge(id);
  if (current.attempts > 0 && (patch.setup !== undefined || patch.languageCode !== undefined)) {
    throw new HttpError(
      "CONFLICT",
      "Players have already attempted this challenge: its test can't change",
    );
  }
  try {
    await prisma.$transaction(async (tx) => {
      await tx.dailyChallenge.update({
        where: { id },
        data: {
          ...(patch.title !== undefined && { title: patch.title }),
          ...(patch.description !== undefined && { description: patch.description }),
          ...(patch.languageCode !== undefined && { languageCode: patch.languageCode }),
          ...(patch.setup !== undefined && { testConfig: patch.setup }),
          ...(patch.criteria !== undefined && { criteria: patch.criteria }),
          ...(patch.xpReward !== undefined && { xpReward: patch.xpReward }),
        },
      });
      await audit(tx, {
        actorId: staff.userId,
        action: "challenge.update",
        targetType: "challenge",
        targetId: id,
        metadata: { fields: Object.keys(patch), startsOn: current.startsOn },
      });
    });
  } catch (error) {
    throw toClientError(error);
  }
  return findChallenge(id);
}

export async function deleteChallenge(staff: AuthContext, id: string): Promise<void> {
  const current = await findChallenge(id);
  if (current.attempts > 0) {
    throw new HttpError("CONFLICT", "Players have attempted this challenge; it can't be deleted");
  }
  await prisma.$transaction(async (tx) => {
    await tx.dailyChallenge.delete({ where: { id } });
    await audit(tx, {
      actorId: staff.userId,
      action: "challenge.delete",
      targetType: "challenge",
      targetId: id,
      metadata: { period: current.period, startsOn: current.startsOn, title: current.title },
    });
  });
}
