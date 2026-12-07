import type { PaginationQuery, RaceHistoryItem, RaceResult } from "@typinglab/shared";

import { HttpError } from "../../utils/http-error.js";
import { toPage, toSkipTake } from "../../utils/http/pagination.js";
import type { Page } from "../../utils/http/response.js";
import { raceRepository } from "./race.repository.js";

/** The user's finished races, newest first. */
export async function raceHistory(
  userId: string,
  query: PaginationQuery,
): Promise<Page<RaceHistoryItem>> {
  const { skip, take } = toSkipTake(query);
  const { rows, total } = await raceRepository.history(userId, skip, take);
  return toPage(
    rows.map((row) => {
      const result = row.results[0]?.attempt?.result ?? null;
      const winner = row.competition.participants[0]?.user;
      return {
        competitionId: row.competition.id,
        type: row.competition.type,
        endedAt: (row.competition.endedAt ?? new Date(0)).toISOString(),
        players: row.competition._count.participants,
        place: row.finalPlace,
        status: row.status,
        wpm: result?.wpm ?? null,
        accuracy: result?.accuracy ?? null,
        winner: winner ? (winner.profile?.displayName ?? winner.username) : null,
        ratingDelta:
          row.ratingBefore !== null && row.ratingAfter !== null
            ? Math.round((row.ratingAfter - row.ratingBefore) * 10) / 10
            : null,
      };
    }),
    total,
    query,
  );
}

/** A race's stored standings, for its participants only (404 otherwise). */
export async function raceResult(competitionId: string, userId: string): Promise<RaceResult> {
  const competition = await raceRepository.findResult(competitionId, userId);
  if (!competition) throw HttpError.notFound("Race");
  const participants = competition.participants
    .map((participant) => {
      const attempt = participant.results[0]?.attempt ?? null;
      return {
        username: participant.user.username,
        displayName: participant.user.profile?.displayName ?? participant.user.username,
        avatarUrl: participant.user.profile?.avatarUrl ?? null,
        place: participant.finalPlace,
        status: participant.status,
        wpm: attempt?.result?.wpm ?? null,
        accuracy: attempt?.result?.accuracy ?? null,
        verified: attempt?.integrityStatus === "VERIFIED",
      };
    })
    .sort((a, b) => (a.place ?? Number.MAX_SAFE_INTEGER) - (b.place ?? Number.MAX_SAFE_INTEGER));
  return {
    competitionId: competition.id,
    type: competition.type,
    status: competition.status,
    startedAt: competition.startedAt?.toISOString() ?? null,
    endedAt: competition.endedAt?.toISOString() ?? null,
    // A JSON column: pass it on only if it is an object (anything else is a corrupt row).
    settings: isRecord(competition.settings) ? competition.settings : {},
    participants,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
