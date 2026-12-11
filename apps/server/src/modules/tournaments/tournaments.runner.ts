import {
  bracketPlaces,
  firstRound,
  LANGUAGES,
  nextRound,
  TOURNAMENT_LIMITS,
  type BracketMatch,
  type LanguageCode,
} from "@typinglab/shared";

import type { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../services/database.js";
import { logger } from "../../utils/logger.js";
import { findActiveSeason } from "../rating/rating.service.js";
import type { RaceService } from "../race/race.service.js";
import { readState, tournamentInclude, type TournamentState } from "./tournaments.service.js";

/**
 * Runs tournaments on a beat: at the start time it seeds the players who are online into a
 * bracket, opens each round's one-on-one races, reads the winners, and opens the next round
 * after a short break, down to a champion. Everything it decides is written to the
 * tournament's row first, so a restart picks up where it left off (one instance only, like
 * the race rooms: docs/MULTIPLAYER.md §6).
 *
 * A match nobody won (both left, no verified result, or its room is gone) goes to the better
 * seed; a player already racing elsewhere when their match opens forfeits it.
 */
export class TournamentRunner {
  private readonly timer: NodeJS.Timeout;
  private running = false;

  constructor(
    private readonly race: RaceService,
    tickMs = 3000,
    private readonly now: () => number = Date.now,
  ) {
    this.timer = setInterval(() => {
      void this.tick();
    }, tickMs);
    this.timer.unref();
  }

  stop(): void {
    clearInterval(this.timer);
  }

  async tick(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const now = new Date(this.now());
      const due = await prisma.tournament.findMany({
        where: {
          OR: [{ status: "REGISTRATION", startsAt: { lte: now } }, { status: "IN_PROGRESS" }],
        },
        include: tournamentInclude,
      });
      for (const row of due) {
        try {
          if (row.status === "REGISTRATION") await this.begin(row);
          else await this.advance(row);
        } catch (error) {
          logger.error("Tournament step failed", { slug: row.slug, error: String(error) });
        }
      }
    } finally {
      this.running = false;
    }
  }

  /** Start time: seed whoever is here, by rating, and open round one. */
  private async begin(row: Row): Promise<void> {
    const present = row.participants.filter(
      (participant) =>
        participant.status === "REGISTERED" && this.race.isOnline(participant.userId),
    );
    const missing = row.participants.filter(
      (participant) => !present.some((here) => here.userId === participant.userId),
    );
    if (present.length < 2) {
      await prisma.tournament.update({
        where: { id: row.id },
        data: { status: "CANCELLED", endsAt: new Date(this.now()) },
      });
      logger.info("Tournament cancelled: too few players online", { slug: row.slug });
      return;
    }
    const season = await findActiveSeason(new Date(this.now()));
    const ratings = season
      ? await prisma.competitionRating.findMany({
          where: { seasonId: season.id, userId: { in: present.map((entry) => entry.userId) } },
          select: { userId: true, rating: true },
        })
      : [];
    const rating = new Map(ratings.map((entry) => [entry.userId, entry.rating]));
    // Best rating first; unrated players after, in the order they signed up.
    const seeded = [...present]
      .sort((a, b) => (rating.get(b.userId) ?? 0) - (rating.get(a.userId) ?? 0))
      .map((entry) => entry.userId);
    const state: TournamentState = {
      ...readState(row.settings),
      rounds: [firstRound(seeded)],
      nextRoundAt: null,
    };
    await prisma.$transaction([
      ...seeded.map((userId, index) =>
        prisma.tournamentParticipant.update({
          where: { tournamentId_userId: { tournamentId: row.id, userId } },
          data: { seed: index + 1, status: "ACTIVE" },
        }),
      ),
      prisma.tournamentParticipant.updateMany({
        where: { tournamentId: row.id, userId: { in: missing.map((entry) => entry.userId) } },
        data: { status: "WITHDRAWN" },
      }),
      prisma.tournament.update({
        where: { id: row.id },
        data: { status: "IN_PROGRESS", settings: state },
      }),
    ]);
    logger.info("Tournament started", { slug: row.slug, players: seeded.length });
    await this.openRound(row, state);
  }

  /** Opens the current round's races that aren't open yet. */
  private async openRound(row: Row, state: TournamentState): Promise<void> {
    const index = state.rounds.length - 1;
    const round = state.rounds[index];
    if (!round) return;
    const language = (state.language in LANGUAGES ? state.language : "en") as LanguageCode;
    for (const match of round) {
      if (match.winner !== null || match.code !== null) continue;
      const [first, second] = match.players;
      if (!first || !second) continue;
      // Racing elsewhere right now: that player forfeits (the other goes through).
      const busy = match.players.filter((player) => this.race.isRacing(player));
      if (busy.length > 0) {
        match.winner = busy.includes(first) ? (busy.includes(second) ? first : second) : first;
        continue;
      }
      for (const player of match.players) await this.race.leave(player); // out of any lobby
      try {
        const room = await this.race.createMatch(match.players, language, {
          wordCount: state.wordCount,
          tournament: { id: row.id, slug: row.slug, name: row.name, round: index + 1 },
        });
        match.code = room.code;
        for (const player of match.players) {
          const opponent = row.participants.find(
            (entry) => entry.userId !== player && match.players.includes(entry.userId),
          );
          this.race.sendTournamentMatch(player, {
            slug: row.slug,
            code: room.code,
            round: index + 1,
            opponent: opponent?.user.profile?.displayName ?? opponent?.user.username ?? "?",
          });
        }
      } catch (error) {
        // The race couldn't open (a player started another one meanwhile): better seed on.
        logger.warn("Tournament match could not open", { slug: row.slug, error: String(error) });
        match.winner = first;
      }
    }
    await this.save(row.id, state);
  }

  /** Reads finished matches; when the round is done, opens the next (after a break). */
  private async advance(row: Row): Promise<void> {
    const state = readState(row.settings);
    const round = state.rounds.at(-1);
    if (!round) return;
    let changed = false;
    for (const match of round) {
      if (match.winner !== null || match.code === null) continue;
      const outcome = this.race.matchOutcome(match.code);
      if (!outcome.done) continue;
      match.winner =
        outcome.winner && match.players.includes(outcome.winner)
          ? outcome.winner
          : (match.players[0] ?? null);
      changed = true;
    }
    // Matches never opened (a restart between deciding and opening): open them now.
    if (round.some((match) => match.winner === null && match.code === null)) {
      await this.openRound(row, state);
      return;
    }
    if (round.some((match) => match.winner === null)) {
      if (changed) await this.save(row.id, state);
      return;
    }
    if (round.length === 1) {
      await this.complete(row, state);
      return;
    }
    if (state.nextRoundAt === null) {
      state.nextRoundAt = this.now() + TOURNAMENT_LIMITS.roundBreakMs;
      await this.markEliminated(row.id, round);
      await this.save(row.id, state);
      return;
    }
    if (this.now() < state.nextRoundAt) return;
    state.rounds.push(nextRound(round));
    state.nextRoundAt = null;
    await this.save(row.id, state);
    await this.openRound(row, state);
  }

  private async markEliminated(tournamentId: string, round: readonly BracketMatch[]) {
    const losers = round.flatMap((match) =>
      match.players.filter((player) => player !== match.winner),
    );
    await prisma.tournamentParticipant.updateMany({
      where: { tournamentId, userId: { in: losers } },
      data: { status: "ELIMINATED" },
    });
  }

  private async complete(row: Row, state: TournamentState): Promise<void> {
    const places = bracketPlaces(state.rounds);
    await prisma.$transaction([
      ...[...places].map(([userId, place]) =>
        prisma.tournamentParticipant.update({
          where: { tournamentId_userId: { tournamentId: row.id, userId } },
          data: { finalRank: place, status: place === 1 ? "ACTIVE" : "ELIMINATED" },
        }),
      ),
      prisma.tournament.update({
        where: { id: row.id },
        data: { status: "COMPLETED", endsAt: new Date(this.now()), settings: state },
      }),
    ]);
    logger.info("Tournament completed", { slug: row.slug });
  }

  private async save(id: string, state: TournamentState): Promise<void> {
    await prisma.tournament.update({ where: { id }, data: { settings: state } });
  }
}

type Row = Prisma.TournamentGetPayload<{ include: typeof tournamentInclude }>;
