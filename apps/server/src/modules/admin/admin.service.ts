import type { AuditLogEntry, AuditLogQuery } from "@typinglab/shared";

import { toPage } from "../../utils/http/pagination.js";
import type { Page } from "../../utils/http/response.js";
import { adminRepository } from "./admin.repository.js";

export async function listAuditLogs(query: AuditLogQuery): Promise<Page<AuditLogEntry>> {
  const [entries, total] = await adminRepository.listAuditLogs(query);
  return toPage(
    entries.map((entry) => ({
      id: entry.id,
      action: entry.action,
      targetType: entry.targetType,
      targetId: entry.targetId,
      metadata: entry.metadata,
      actor: entry.actor,
      createdAt: entry.createdAt.toISOString(),
    })),
    total,
    query,
  );
}
