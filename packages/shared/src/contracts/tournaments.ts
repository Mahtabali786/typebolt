import { z } from "zod";

import { LANGUAGE_CODES } from "../constants/typing.js";
import { isoDateTime } from "./api.js";

/** The weekly tournament: single elimination, one-on-one races, at a fixed time. */
export const TOURNAMENT_LIMITS = {
  maxPlayers: 16,
  /** Saturday (days after Monday) and hour (UTC) it starts. */
  startDay: 5,
  startHourUtc: 18,
  /** Words per match: short and sharp. */
  wordCount: 30,
  /** Rest between rounds. */
  roundBreakMs: 20_000,
} as const;

export const tournamentPlayerSchema = z.object({
  username: z.string(),
  displayName: z.string(),
  seed: z.number().int().nullable(),
});
export type TournamentPlayer = z.infer<typeof tournamentPlayerSchema>;

export const tournamentMatchSchema = z.object({
  players: z.array(tournamentPlayerSchema),
  /** Username of who went through. */
  winner: z.string().nullable(),
  /** The match's race room while it runs (watchable), once opened. */
  code: z.string().nullable(),
});
export type TournamentMatch = z.infer<typeof tournamentMatchSchema>;

export const tournamentSummarySchema = z.object({
  slug: z.string(),
  name: z.string(),
  status: z.enum(["DRAFT", "REGISTRATION", "IN_PROGRESS", "COMPLETED", "CANCELLED"]),
  language: z.enum(LANGUAGE_CODES),
  startsAt: isoDateTime,
  maxPlayers: z.number().int(),
  registered: z.array(tournamentPlayerSchema),
  /** Whether the viewer is registered (false signed out). */
  joined: z.boolean(),
  rounds: z.array(z.array(tournamentMatchSchema)),
  /** When the next round opens (between rounds). */
  nextRoundAt: isoDateTime.nullable(),
  champion: tournamentPlayerSchema.nullable(),
});
export type TournamentSummary = z.infer<typeof tournamentSummarySchema>;

/** A player's tournament race is ready: sent to them over the socket. */
export interface TournamentMatchEvent {
  slug: string;
  code: string;
  round: number;
  opponent: string;
}
