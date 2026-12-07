import type { AdminCompetition, AdminCompetitionQuery, LiveRoom } from "@typinglab/shared";

import type { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../services/database.js";
import type { AuthContext } from "../../types/auth.js";
import { HttpError } from "../../utils/http-error.js";
import { toPage, toSkipTake } from "../../utils/http/pagination.js";
import type { Page } from "../../utils/http/response.js";
import { getRaceService } from "../race/race.instance.js";
import { audit } from "./admin.audit.js";

/** Competition monitoring (docs/ADMIN.md §4.3): live rooms and the stored race history. */

export function liveRooms(): LiveRoom[] {
  return getRaceService()?.monitorRooms() ?? [];
}

export async function listCompetitions(
  query: AdminCompetitionQuery,
): Promise<Page<AdminCompetition>> {
  const where: Prisma.CompetitionWhereInput = {
    ...(query.status && { status: query.status }),
    ...(query.type && { type: query.type }),
    ...((query.from ?? query.to) && {
      createdAt: { ...(query.from && { gte: query.from }), ...(query.to && { lte: query.to }) },
    }),
    ...(query.player && {
      participants: { some: { user: { username: query.player.toLowerCase() } } },
    }),
  };
  const [rows, total] = await Promise.all([
    prisma.competition.findMany({
      where,
      orderBy: [{ createdAt: query.sort.direction }, { id: query.sort.direction }],
      ...toSkipTake(query),
      select: {
        id: true,
        type: true,
        status: true,
        languageCode: true,
        createdAt: true,
        startedAt: true,
        endedAt: true,
        ratedAt: true,
        _count: { select: { participants: true } },
        participants: {
          where: { finalPlace: 1 },
          take: 1,
          select: { user: { select: { username: true } } },
        },
      },
    }),
    prisma.competition.count({ where }),
  ]);
  return toPage(
    rows.map((row) => ({
      id: row.id,
      type: row.type,
      status: row.status,
      language: row.languageCode,
      players: row._count.participants,
      winner: row.participants[0]?.user.username ?? null,
      rated: row.ratedAt !== null,
      createdAt: row.createdAt.toISOString(),
      startedAt: row.startedAt?.toISOString() ?? null,
      endedAt: row.endedAt?.toISOString() ?? null,
    })),
    total,
    query,
  );
}

/** Cancels a live room; its players see that a moderator cancelled it. */
export async function cancelRoom(staff: AuthContext, code: string, reason: string): Promise<void> {
  const service = getRaceService();
  const cancelled = await service?.cancelByStaff(code.toUpperCase());
  if (!cancelled) throw HttpError.notFound("Live room");
  await prisma.$transaction((tx) =>
    audit(tx, {
      actorId: staff.userId,
      action: "competition.cancel",
      targetType: "competition",
      targetId: cancelled.competitionId,
      metadata: { code: code.toUpperCase(), reason },
    }),
  );
}
