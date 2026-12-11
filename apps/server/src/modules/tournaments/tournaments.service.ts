import {
  cupWeekStart,
  LANGUAGES,
  TOURNAMENT_LIMITS,
  type BracketMatch,
  type LanguageCode,
  type TournamentPlayer,
  type TournamentSummary,
} from "@typinglab/shared";
import { z } from "zod";

import { prisma } from "../../services/database.js";
import { HttpError } from "../../utils/http-error.js";

const DAY_MS = 86_400_000;

/** What a tournament keeps in its `settings` document: its rules and the bracket so far. */
export const tournamentStateSchema = z.object({
  language: z.string(),
  wordCount: z.number().int(),
  rounds: z
    .array(
      z.array(
        z.object({
          players: z.array(z.string()),
          winner: z.string().nullable(),
          code: z.string().nullable(),
        }),
      ),
    )
    .default([]),
  /** Server time the next round opens (between rounds). */
  nextRoundAt: z.number().nullable().default(null),
});
export type TournamentState = z.infer<typeof tournamentStateSchema>;

export const tournamentInclude = {
  participants: {
    select: {
      userId: true,
      seed: true,
      status: true,
      user: { select: { username: true, profile: { select: { displayName: true } } } },
    },
    orderBy: { registeredAt: "asc" as const },
  },
} as const;

export function readState(settings: unknown): TournamentState {
  return tournamentStateSchema.parse(settings);
}

/** Saturday 18:00 UTC of the week starting `weekStart` (a Monday). */
function startOfWeek(weekStart: Date): Date {
  return new Date(
    weekStart.getTime() +
      TOURNAMENT_LIMITS.startDay * DAY_MS +
      TOURNAMENT_LIMITS.startHourUtc * 3_600_000,
  );
}

/** The week's tournament, opened once by whoever asks first. */
async function weekly(weekStart: Date, language: LanguageCode = "en") {
  const slug = `weekly-${weekStart.toISOString().slice(0, 10)}`;
  const state: TournamentState = {
    language,
    wordCount: TOURNAMENT_LIMITS.wordCount,
    rounds: [],
    nextRoundAt: null,
  };
  return prisma.tournament.upsert({
    where: { slug },
    create: {
      slug,
      name: `Saturday Cup · ${LANGUAGES[language].name}`,
      description: "One-on-one knockout races. The last typist standing wins.",
      format: "SINGLE_ELIMINATION",
      status: "REGISTRATION",
      maxParticipants: TOURNAMENT_LIMITS.maxPlayers,
      settings: state,
      startsAt: startOfWeek(weekStart),
    },
    update: {},
    include: tournamentInclude,
  });
}

/** This week's tournament, or next week's once this one is over. */
export async function currentWeekly(now = new Date()) {
  const row = await weekly(cupWeekStart(now));
  const over = row.status === "COMPLETED" || row.status === "CANCELLED";
  const started = row.startsAt !== null && now >= row.startsAt;
  if (over && started && now.getTime() - (row.startsAt?.getTime() ?? 0) > 6 * 3_600_000) {
    return weekly(new Date(cupWeekStart(now).getTime() + 7 * DAY_MS));
  }
  return row;
}

type Row = Awaited<ReturnType<typeof weekly>>;

export function summarize(row: Row, viewerId: string | undefined): TournamentSummary {
  const state = readState(row.settings);
  const people = new Map<string, TournamentPlayer>(
    row.participants.map((participant) => [
      participant.userId,
      {
        username: participant.user.username,
        displayName: participant.user.profile?.displayName ?? participant.user.username,
        seed: participant.seed,
      },
    ]),
  );
  const player = (id: string): TournamentPlayer =>
    people.get(id) ?? { username: "unknown", displayName: "Unknown", seed: null };
  const champion = row.status === "COMPLETED" ? (state.rounds.at(-1)?.[0]?.winner ?? null) : null;
  return {
    slug: row.slug,
    name: row.name,
    status: row.status,
    language: (state.language in LANGUAGES ? state.language : "en") as LanguageCode,
    startsAt: (row.startsAt ?? row.createdAt).toISOString(),
    maxPlayers: row.maxParticipants ?? TOURNAMENT_LIMITS.maxPlayers,
    registered: row.participants
      .filter((participant) => participant.status !== "WITHDRAWN")
      .map((participant) => player(participant.userId)),
    joined: row.participants.some(
      (participant) => participant.userId === viewerId && participant.status !== "WITHDRAWN",
    ),
    rounds: state.rounds.map((round) =>
      round.map((match: BracketMatch) => ({
        players: match.players.map(player),
        winner: match.winner ? player(match.winner).username : null,
        code: match.code,
      })),
    ),
    nextRoundAt: state.nextRoundAt === null ? null : new Date(state.nextRoundAt).toISOString(),
    champion: champion ? player(champion) : null,
  };
}

export async function getWeeklyTournament(viewerId: string | undefined) {
  return summarize(await currentWeekly(), viewerId);
}

async function findBySlug(slug: string) {
  const row = await prisma.tournament.findUnique({ where: { slug }, include: tournamentInclude });
  if (!row) throw HttpError.notFound("Tournament");
  return row;
}

export async function getTournament(slug: string, viewerId: string | undefined) {
  return summarize(await findBySlug(slug), viewerId);
}

/** Signs up for a tournament that hasn't started (accounts only: guests can't). */
export async function register(slug: string, userId: string, now = new Date()) {
  const row = await findBySlug(slug);
  if (row.status !== "REGISTRATION" || (row.startsAt && now >= row.startsAt)) {
    throw new HttpError("CONFLICT", "Registration for this tournament has closed");
  }
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { isGuest: true } });
  if (!user || user.isGuest) {
    throw new HttpError("FORBIDDEN", "Create a free account to enter tournaments");
  }
  const taken = row.participants.filter((participant) => participant.status !== "WITHDRAWN");
  if (
    !taken.some((participant) => participant.userId === userId) &&
    taken.length >= (row.maxParticipants ?? TOURNAMENT_LIMITS.maxPlayers)
  ) {
    throw new HttpError("CONFLICT", "This tournament is full");
  }
  await prisma.tournamentParticipant.upsert({
    where: { tournamentId_userId: { tournamentId: row.id, userId } },
    create: { tournamentId: row.id, userId },
    update: { status: "REGISTERED" },
  });
  return getTournament(slug, userId);
}

export async function withdraw(slug: string, userId: string) {
  const row = await findBySlug(slug);
  if (row.status !== "REGISTRATION") {
    throw new HttpError("CONFLICT", "The tournament has started");
  }
  await prisma.tournamentParticipant.deleteMany({ where: { tournamentId: row.id, userId } });
  return getTournament(slug, userId);
}
