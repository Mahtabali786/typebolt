import { z } from "zod";

import { RACE_STATES } from "../race/state.js";
import { testSetupSchema } from "../text/setup.js";
import { languageCodeSchema } from "./typing.js";

/**
 * Multiplayer race contracts (docs/MULTIPLAYER.md). Every client → server payload has a
 * Zod schema and is validated on the server; server → client payloads are typed here and
 * produced only by the server.
 */

export const RACE_LIMITS = {
  minPlayers: 2,
  maxPlayers: 10,
  /** Countdown between the start decision and the first allowed keystroke. */
  countdownMs: 5000,
  /** Extra time after the limit for the last submissions to arrive. */
  submissionGraceMs: 10_000,
  /** How long a disconnected player keeps their seat in the lobby. */
  lobbyReconnectMs: 30_000,
  /** Progress updates accepted per second per socket (more are dropped). */
  progressPerSecond: 8,
} as const;

/** Six characters without look-alikes (no 0/O, 1/I/L). */
export const ROOM_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const roomCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-HJ-KM-NP-Z2-9]{6}$/, "Enter the six-character room code");

export const RACE_TEXT_SOURCES = ["words", "passage"] as const;

const raceSettingFields = {
  language: languageCodeSchema,
  /** Common words, or a random prose passage from the content library. */
  text: z.enum(RACE_TEXT_SOURCES),
  wordCount: z.number().int().min(10).max(100),
  timeLimitSeconds: z.number().int().min(30).max(300),
};

export const raceSettingsSchema = z.strictObject({
  language: raceSettingFields.language.default("en"),
  text: raceSettingFields.text.default("words"),
  wordCount: raceSettingFields.wordCount.default(30),
  timeLimitSeconds: raceSettingFields.timeLimitSeconds.default(120),
});
export type RaceSettings = z.infer<typeof raceSettingsSchema>;

export const ROOM_VISIBILITIES = ["PUBLIC", "PRIVATE"] as const;
export type RoomVisibility = (typeof ROOM_VISIBILITIES)[number];

// --- Client → server payloads ---------------------------------------------------------------

export const createRoomSchema = z.strictObject({
  visibility: z.enum(ROOM_VISIBILITIES).default("PRIVATE"),
  maxPlayers: z.number().int().min(RACE_LIMITS.minPlayers).max(RACE_LIMITS.maxPlayers).default(5),
  settings: raceSettingsSchema.default(raceSettingsSchema.parse({})),
});
export type CreateRoomRequest = z.input<typeof createRoomSchema>;

export const joinRoomSchema = z.strictObject({ code: roomCodeSchema });
export const quickRaceSchema = z.strictObject({ language: languageCodeSchema.default("en") });
export const setReadySchema = z.strictObject({ ready: z.boolean() });
export const updateSettingsSchema = z.strictObject({
  /** Only the fields sent change (no defaults here: they would reset the others). */
  settings: z.strictObject(raceSettingFields).partial(),
  maxPlayers: z.number().int().min(RACE_LIMITS.minPlayers).max(RACE_LIMITS.maxPlayers).optional(),
});
/** Characters typed so far, for the live progress bars only (never for results). */
export const raceProgressSchema = z.strictObject({ chars: z.number().int().min(0).max(10_000) });
export const emptySchema = z.strictObject({}).default({});

// --- Server → client payloads ---------------------------------------------------------------

export interface RacePlayer {
  username: string;
  displayName: string;
  avatarUrl: string | null;
  isHost: boolean;
  ready: boolean;
  connected: boolean;
  /** 0–1 share of the text typed (live display; reported by the player's client). */
  progress: number;
  /** Server-scored result once submitted. */
  result: { wpm: number; accuracy: number; completed: boolean; verified: boolean } | null;
  place: number | null;
  outcome: "FINISHED" | "DNF" | "LEFT" | null;
}

export interface RoomState {
  code: string;
  competitionId: string;
  visibility: RoomVisibility;
  state: (typeof RACE_STATES)[number];
  maxPlayers: number;
  settings: RaceSettings;
  players: RacePlayer[];
  /** Server clock (ms since epoch) when this snapshot was made. */
  serverTime: number;
  /** Server timestamps; clients derive their countdown and clocks from these. */
  countdownStartedAt: number | null;
  startsAt: number | null;
  endsAt: number | null;
  /** Why the room was cancelled, when it was. */
  reason: string | null;
}

/** The private part of a race: this player's issued test (same text for everyone). */
export const raceAssignmentSchema = z.object({
  code: z.string(),
  attemptId: z.uuid(),
  seed: z.number().int(),
  setup: testSetupSchema,
  expiresAt: z.string(),
  startsAt: z.number(),
  endsAt: z.number(),
});
export type RaceAssignment = z.infer<typeof raceAssignmentSchema>;

export interface RaceProgressEvent {
  username: string;
  progress: number;
}

/** `GET /races/public`: open public rooms, for the lobby list. */
export const publicRoomSummarySchema = z.object({
  code: z.string(),
  host: z.string(),
  players: z.number().int(),
  maxPlayers: z.number().int(),
  state: z.enum(RACE_STATES),
  settings: raceSettingsSchema,
});
export type PublicRoomSummary = z.infer<typeof publicRoomSummarySchema>;

export const RACE_ERROR_CODES = [
  "UNAUTHORIZED",
  "VALIDATION_FAILED",
  "NOT_FOUND",
  "ROOM_FULL",
  "INVALID_STATE",
  "FORBIDDEN",
  "RATE_LIMITED",
  "INTERNAL_ERROR",
] as const;
export type RaceErrorCode = (typeof RACE_ERROR_CODES)[number];

export type Ack<T> =
  { ok: true; data: T } | { ok: false; error: { code: RaceErrorCode; message: string } };
