import type { Prisma } from "../../generated/prisma/client.js";

export interface AuditEntry {
  actorId: string;
  /** Dotted action code, e.g. "user.suspend". */
  action: string;
  targetType: string;
  targetId: string;
  /** Context for the log: reasons, before/after values. Never secrets or personal data. */
  metadata?: Prisma.InputJsonValue;
}

/** Writes an audit entry inside the transaction that makes the change it records. */
export function audit(tx: Prisma.TransactionClient, entry: AuditEntry) {
  return tx.adminAuditLog.create({
    data: {
      actorId: entry.actorId,
      action: entry.action,
      targetType: entry.targetType,
      targetId: entry.targetId,
      ...(entry.metadata !== undefined && { metadata: entry.metadata }),
    },
  });
}
