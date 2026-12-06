import type { AuditLogQuery } from "@typinglab/shared";

import type { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../services/database.js";
import { dateRangeFilter, definedOnly } from "../../utils/http/filters.js";
import { toOrderBy, toSkipTake } from "../../utils/http/pagination.js";

export const adminRepository = {
  listAuditLogs(query: AuditLogQuery) {
    const where: Prisma.AdminAuditLogWhereInput = definedOnly({
      action: query.action,
      actorId: query.actorId,
      targetType: query.targetType,
      createdAt: dateRangeFilter(query),
    });
    return prisma.$transaction([
      prisma.adminAuditLog.findMany({
        where,
        include: { actor: { select: { id: true, username: true } } },
        orderBy: toOrderBy<
          AuditLogQuery["sort"]["field"],
          Prisma.AdminAuditLogOrderByWithRelationInput
        >(query.sort, { createdAt: (direction) => ({ createdAt: direction }) }, (direction) => ({
          id: direction,
        })),
        ...toSkipTake(query),
      }),
      prisma.adminAuditLog.count({ where }),
    ]);
  },
};
