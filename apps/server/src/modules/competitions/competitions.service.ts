import type { CompetitionDetail, CompetitionsQuery, CompetitionSummary } from "@typinglab/shared";

import { HttpError } from "../../utils/http-error.js";
import { toPage } from "../../utils/http/pagination.js";
import type { Page } from "../../utils/http/response.js";
import {
  competitionsRepository,
  type CompetitionWithDetail,
  type CompetitionWithSummary,
} from "./competitions.repository.js";

interface UserRefRow {
  username: string;
  profile: { displayName: string } | null;
}

/** Display name falls back to the handle when a profile is missing (e.g. anonymised users). */
export function toUserRef(user: UserRefRow): { username: string; displayName: string } {
  return { username: user.username, displayName: user.profile?.displayName ?? user.username };
}

function toSummary(competition: CompetitionWithSummary): CompetitionSummary {
  return {
    id: competition.id,
    type: competition.type,
    status: competition.status,
    visibility: competition.visibility,
    name: competition.name,
    languageCode: competition.languageCode,
    roundCount: competition.roundCount,
    participantCount: competition._count.participants,
    host: competition.host && toUserRef(competition.host),
    createdAt: competition.createdAt.toISOString(),
    startedAt: competition.startedAt?.toISOString() ?? null,
    endedAt: competition.endedAt?.toISOString() ?? null,
  };
}

function toDetail(competition: CompetitionWithDetail): CompetitionDetail {
  return {
    ...toSummary(competition),
    participants: competition.participants.map((participant) => ({
      ...toUserRef(participant.user),
      status: participant.status,
      finalPlace: participant.finalPlace,
      ratingBefore: participant.ratingBefore,
      ratingAfter: participant.ratingAfter,
    })),
  };
}

export async function listPublicLobbies(
  query: CompetitionsQuery,
): Promise<Page<CompetitionSummary>> {
  const [competitions, total] = await competitionsRepository.listPublicLobbies(query);
  return toPage(competitions.map(toSummary), total, query);
}

/** Competition ids are unguessable UUIDs, so holding one is the capability to view it. */
export async function getCompetition(id: string): Promise<CompetitionDetail> {
  const competition = await competitionsRepository.findById(id);
  if (!competition) throw HttpError.notFound("Competition");
  return toDetail(competition);
}
