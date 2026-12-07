import type { AuditLogEntry, AuditLogQuery } from "@typinglab/shared";

import { toPage } from "../../utils/http/pagination.js";
import type { Page } from "../../utils/http/response.js";
import { adminRepository } from "./admin.repository.js";

interface AuditRow {
  id: string;
  action: string;
  targetType: string;
  targetId: string;
  metadata: unknown;
  actor: { id: string; username: string } | null;
  createdAt: Date;
}

export function toAuditEntry(entry: AuditRow): AuditLogEntry {
  return {
    id: entry.id,
    action: entry.action,
    targetType: entry.targetType,
    targetId: entry.targetId,
    metadata: entry.metadata,
    actor: entry.actor,
    createdAt: entry.createdAt.toISOString(),
  };
}

export async function listAuditLogs(query: AuditLogQuery): Promise<Page<AuditLogEntry>> {
  const [entries, total] = await adminRepository.listAuditLogs(query);
  return toPage(entries.map(toAuditEntry), total, query);
}
