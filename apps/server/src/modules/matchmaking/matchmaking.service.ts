import type { MatchmakingRecordDto, PaginationQuery } from "@typinglab/shared";

import { toPage } from "../../utils/http/pagination.js";
import type { Page } from "../../utils/http/response.js";
import { matchmakingRepository } from "./matchmaking.repository.js";

export async function listHistory(
  userId: string,
  query: PaginationQuery,
): Promise<Page<MatchmakingRecordDto>> {
  const [records, total] = await matchmakingRepository.listHistory(userId, query);
  return toPage(
    records.map((record) => ({
      id: record.id,
      type: record.type,
      languageCode: record.languageCode,
      outcome: record.outcome,
      // Derived, not stored: the two timestamps are the source of truth.
      waitMs: Math.max(0, record.resolvedAt.getTime() - record.queuedAt.getTime()),
      queuedAt: record.queuedAt.toISOString(),
      competitionId: record.competitionId,
    })),
    total,
    query,
  );
}
