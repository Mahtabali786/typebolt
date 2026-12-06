import { z } from "zod";

import { isoDateTime } from "./api.js";
import {
  dateRangeQueryShape,
  paginationQueryShape,
  refineDateRange,
  sortQuery,
  uuidParam,
} from "./query.js";

export const auditLogQuerySchema = z
  .object({
    ...paginationQueryShape,
    ...dateRangeQueryShape,
    sort: sortQuery(["createdAt"], "-createdAt"),
    action: z.string().max(100).optional(),
    actorId: uuidParam.optional(),
    targetType: z.string().max(50).optional(),
  })
  .superRefine(refineDateRange);
export type AuditLogQuery = z.infer<typeof auditLogQuerySchema>;

export const auditLogEntrySchema = z.object({
  id: z.uuid(),
  action: z.string(),
  targetType: z.string(),
  targetId: z.string(),
  metadata: z.unknown(),
  actor: z.object({ id: z.uuid(), username: z.string() }).nullable(),
  createdAt: isoDateTime,
});
export type AuditLogEntry = z.infer<typeof auditLogEntrySchema>;
