import { z } from "zod";

import type { LanguageCode } from "../constants/typing.js";
import { RACE_MODES } from "../race/ranking.js";
import { RACE_STATES } from "../race/state.js";
import { testSetupSchema } from "../text/setup.js";
import type { RaceCharacter, RaceEffect, RaceSkin } from "./typing-display.js";
import { engineEventSchema } from "./tests.js";
import { languageCodeSchema } from "./typing.js";

/**
 * Multiplayer race contracts (docs/MULTIPLAYER.md). Every client → server payload has a
 * Zod schema and is validated on the server; server → client payloads are typed here and
 * produced only by the server.
 */

export const RACE_LIMITS = {
  minPlayers: 2,
  maxPlayers: 20,
  /**
   * The countdown starts as soon as a second player is in (public and link-only rooms).
   * Others can still join during it, until this long before the start.
   */
  lateJoinCutoffMs: 1500,
  /** Seats in a public room (Quick Join). */
  publicRoomSize: 20,
  /** Countdown between the start decision and the first allowed keystroke. */
  countdownMs: 5000,
  /** Extra time after the limit for the last submissions to arrive. */
  submissionGraceMs: 10_000,
  /** How long a disconnected player keeps their seat in the lobby. */
  lobbyReconnectMs: 30_000,
  /** Clients send their new keystrokes this often while racing (4 Hz). */
  progressIntervalMs: 250,
  /** Progress batches accepted per second per socket (twice the normal rate, for resends). */
  progressPerSecond: 8,
  /** Most keystroke events in one progress batch. */
  maxProgressEvents: 200,
  /** Live standings are broadcast to the room at most this often (2 Hz), only on change. */
  standingsIntervalMs: 500,
  /** Faster than any sustained human typing (about 300 wpm), measured on the server's clock. */
  maxCharsPerSecond: 25,
  /** Allowance for network delay and clock differences in the progress checks. */
  progressToleranceMs: 1500,
  /** Matched races hold up to this many players. */
  matchSize: 4,
  /** A quick-match search gives up after this long. */
  queueTimeoutMs: 120_000,
  /**
   * Quick Join rooms start on their own: the countdown runs this long once a second player
   * is in, so others can still join (rooms the host created wait for the host instead).
   */
  quickJoinWindowMs: 12_000,
  /**
   * A Quick Join room nobody else has joined gets its first bot after about this long (a
   * random 60–140% of it); 2 to 5 in all (picked at random for each room), the rest
   * dropping in during the countdown.
   */
  botFillMs: 6_000,
  /** A racer who types nothing for this long during a race is removed (result not saved). */
  inactiveMs: 25_000,
} as const;

/**
 * How a room starts. "auto": the countdown begins once a second player is in (Quick Join).
 * "host": the host starts it once two players are in, or it starts by itself when full
 * (rooms someone created). Matched races start as soon as they are made.
 */
export const ROOM_START_MODES = ["auto", "host"] as const;
export type RoomStartMode = (typeof ROOM_START_MODES)[number];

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
  /** Party rules for rooms players create (Quick Join and ranked are always "standard"). */
  mode: z.enum(RACE_MODES),
};

export const raceSettingsSchema = z.strictObject({
  language: raceSettingFields.language.default("en"),
  text: raceSettingFields.text.default("words"),
  wordCount: raceSettingFields.wordCount.default(30),
  timeLimitSeconds: raceSettingFields.timeLimitSeconds.default(120),
  mode: raceSettingFields.mode.default("standard"),
});
export type RaceSettings = z.infer<typeof raceSettingsSchema>;

/** Rooms players can open themselves. */
export const ROOM_VISIBILITIES = ["PUBLIC", "PRIVATE"] as const;
/** `MATCH` rooms are made by matchmaking and closed to everyone else. */
export type RoomVisibility = (typeof ROOM_VISIBILITIES)[number] | "MATCH";

// --- Client → server payloads ---------------------------------------------------------------

export const createRoomSchema = z.strictObject({
  visibility: z.enum(ROOM_VISIBILITIES).default("PRIVATE"),
  maxPlayers: z.number().int().min(RACE_LIMITS.minPlayers).max(RACE_LIMITS.maxPlayers).default(5),
  settings: raceSettingsSchema.default(raceSettingsSchema.parse({})),
  /** "host": the host starts the race (or it starts when full); "auto": once a 2nd player is in. */
  startMode: z.enum(ROOM_START_MODES).default("auto"),
});
export type CreateRoomRequest = z.input<typeof createRoomSchema>;

export const joinRoomSchema = z.strictObject({ code: roomCodeSchema });
export const quickRaceSchema = z.strictObject({ language: languageCodeSchema.default("en") });
/**
 * A race against ghosts: your own best run and the week's fastest or, with a username, that
 * player's best run and yours.
 */
export const ghostRaceSchema = quickRaceSchema.extend({
  username: z.string().trim().toLowerCase().min(1).max(40).optional(),
});
export type GhostRaceRequest = z.input<typeof ghostRaceSchema>;

/** `GET /races/ghosts`: players whose best run you can race. */
export const GHOST_LIST_MAX = 12;
export const raceGhostSchema = z.object({
  username: z.string(),
  displayName: z.string(),
  avatarUrl: z.string().nullable(),
  /** The speed of the run you'd race. */
  wpm: z.number().int(),
  friend: z.boolean(),
});
export type RaceGhost = z.infer<typeof raceGhostSchema>;

export const setReadySchema = z.strictObject({ ready: z.boolean() });

/** Reactions a racer can send to the room: a fixed set, so nothing needs moderating. */
export const RACE_EMOTES = ["👋", "👏", "🔥", "😅", "😮", "gg"] as const;
export type RaceEmote = (typeof RACE_EMOTES)[number];
export const sendEmoteSchema = z.strictObject({ emote: z.enum(RACE_EMOTES) });

/** A reaction shown over the sender's lane for a moment. */
/** A friend asked you to their room (sent to every tab of the invited player). */
export interface RoomInviteEvent {
  code: string;
  from: { username: string; displayName: string };
  language: LanguageCode;
  at: number;
}

/** A friend who is online now, and the room they're in (if it can be joined). */
export interface OnlineFriend {
  username: string;
  displayName: string;
  avatarUrl: string | null;
  /** Their room while it is still taking players; null otherwise. */
  room: string | null;
}

export const inviteFriendSchema = z.object({ username: z.string().trim().min(1).max(40) });

export interface RaceEmoteEvent {
  code: string;
  username: string;
  emote: RaceEmote;
  /** Server time it was sent. */
  at: number;
}
export const updateSettingsSchema = z.strictObject({
  /** Only the fields sent change (no defaults here: they would reset the others). */
  settings: z.strictObject(raceSettingFields).partial(),
  maxPlayers: z.number().int().min(RACE_LIMITS.minPlayers).max(RACE_LIMITS.maxPlayers).optional(),
});
/**
 * New keystrokes since the last acknowledged batch: the engine events from index `from`.
 * The server replays them against the issued text, so live standings come from validated
 * keystrokes, never from a client's claimed position or speed.
 */
export const raceProgressSchema = z.strictObject({
  from: z.number().int().min(0).max(50_000),
  events: z.array(engineEventSchema).max(RACE_LIMITS.maxProgressEvents),
});
export type RaceProgressBatch = z.infer<typeof raceProgressSchema>;
export const queueJoinSchema = z.strictObject({ language: languageCodeSchema.default("en") });
export const emptySchema = z.strictObject({}).default({});

// --- Server → client payloads ---------------------------------------------------------------

export interface RacePlayer {
  username: string;
  displayName: string;
  avatarUrl: string | null;
  isHost: boolean;
  /** Racing without an account, under a generated name. */
  guest: boolean;
  /** The racer's colourway (always one they've unlocked). */
  skin: RaceSkin;
  /**
   * A bot (filling a quiet Quick Join) or a ghost (replaying a past race), with its label.
   * Never stored with the race and never rated.
   */
  virtual: { kind: "bot" | "ghost"; label: string } | null;
  /**
   * After the race (people with an account record): their best race speed in this language
   * before this race (null on their first), and their wins in a row against other people,
   * this race included. Null until the race is stored.
   */
  history: { previousBest: number | null; winStreak: number } | null;
  ready: boolean;
  connected: boolean;
  /**
   * Live, from the server's replay of the player's keystrokes: 0–1 share of the text typed
   * right. Places and the track go by this, so wrong words don't move a racer forward.
   */
  progress: number;
  /** 0–1 share of the text typed, right or wrong: where the racer's caret is in the text. */
  typed: number;
  wpm: number;
  accuracy: number;
  /** Typed to the end of the text (see `result.completed` for whether it counts as finishing). */
  finished: boolean;
  /** Live race position (1 = leading), during and after the race. */
  position: number | null;
  /** The server rejected this player's progress as impossible or malformed. */
  rejected: boolean;
  /** Sudden death: this racer made a mistake; their run counts up to it. */
  out: boolean;
  /** Server-scored result once submitted. */
  result: {
    wpm: number;
    accuracy: number;
    completed: boolean;
    verified: boolean;
    /** How long the run took, from the first keystroke. */
    durationMs: number;
  } | null;
  /**
   * After the race: characters typed right at each second since the start, from the server's
   * replay (the speed chart). Null before the race has finished.
   */
  trace: number[] | null;
  /** After the race: races this player has finished in total, this one included. */
  races: number | null;
  /** Achievements this race unlocked for the player. */
  achievements: { code: string; name: string }[];
  place: number | null;
  outcome: "FINISHED" | "DNF" | "LEFT" | null;
  /** Ranked races, once rated: the rating after the race and the change. */
  rating: { after: number; delta: number } | null;
  /** The character the player races as (their choice in Settings → Typing → Race). */
  character: RaceCharacter;
  /** The typing effect rivals see where this player's caret passes (their own choice). */
  effect: RaceEffect;
}

/** `GET /races/season`: the ranked season now, and your place in it. */
export const raceSeasonSchema = z.object({
  number: z.number().int(),
  name: z.string(),
  endsAt: z.string(),
  /** Null until your first ranked race this season. */
  rating: z.number().nullable(),
  gamesPlayed: z.number().int(),
});
export type RaceSeason = z.infer<typeof raceSeasonSchema>;

/** Where a library passage comes from: shown after a passage race. */
export interface PassageSource {
  title: string;
  /** Author or work, when the passage is a quote; null for the site's own texts. */
  attribution: string | null;
}

export interface RoomState {
  code: string;
  competitionId: string;
  visibility: RoomVisibility;
  state: (typeof RACE_STATES)[number];
  /** Who starts the race (see ROOM_START_MODES). */
  startMode: RoomStartMode;
  /** Opened by Quick Join: titled "Quick Join" rather than after its host. */
  quickJoin: boolean;
  /** A race against ghosts (and bots): just this player, closed to everyone else. */
  practice: boolean;
  /** A tournament match: its tournament and round. */
  tournament: { slug: string; name: string; round: number } | null;
  /** The passage's title and credit, once the race is over (passage races only). */
  source: PassageSource | null;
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
  /** After the race: the room someone opened to race again with the same settings. */
  nextCode: string | null;
  /**
   * The race text, shown to everyone while the room waits (the same text the race will use).
   * Null until the server has picked it, and in matched races.
   */
  preview: string | null;
  /**
   * The race text from the countdown on (every racer has it then), so spectators can follow
   * each racer's caret through it. Null before the countdown.
   */
  text: string | null;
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

export type LiveStanding = Pick<
  RacePlayer,
  "username" | "progress" | "typed" | "wpm" | "accuracy" | "finished" | "position" | "rejected"
>;

/** Throttled live standings for a room (`race:standings`). */
export interface RaceStandingsEvent {
  code: string;
  serverTime: number;
  players: LiveStanding[];
}

/** Acknowledges a progress batch: the number of events the server now holds. */
export interface ProgressAck {
  received: number;
}

// --- Matchmaking ------------------------------------------------------------------------------

export interface QueueStatus {
  language: LanguageCode;
  /** Server time the search started. */
  queuedAt: number;
  /** Recent average net wpm used for matching; null without enough history (matches anyone). */
  skill: number | null;
  /** Accepted skill difference right now; it widens while waiting. Null: anyone. */
  rangeWpm: number | null;
  /** Players searching in this language. */
  searching: number;
  /** Searching as a party: everyone's names (you included); empty when searching alone. */
  party: string[];
}

export interface QueueMatched {
  code: string;
}

export interface QueueEnded {
  reason: "timeout" | "cancelled";
}

// --- History ----------------------------------------------------------------------------------

export const raceHistoryItemSchema = z.object({
  ratingDelta: z.number().nullable(),
  competitionId: z.uuid(),
  type: z.enum(["QUICK", "PRIVATE", "RANKED", "TOURNAMENT"]),
  endedAt: z.string(),
  players: z.number().int(),
  place: z.number().int().nullable(),
  status: z.enum(["JOINED", "FINISHED", "DNF", "LEFT"]),
  wpm: z.number().nullable(),
  accuracy: z.number().nullable(),
  winner: z.string().nullable(),
});
export type RaceHistoryItem = z.infer<typeof raceHistoryItemSchema>;

export const raceResultSchema = z.object({
  competitionId: z.uuid(),
  type: raceHistoryItemSchema.shape.type,
  status: z.enum(["LOBBY", "IN_PROGRESS", "COMPLETED", "CANCELLED"]),
  startedAt: z.string().nullable(),
  endedAt: z.string().nullable(),
  settings: z.record(z.string(), z.unknown()),
  participants: z.array(
    z.object({
      username: z.string(),
      displayName: z.string(),
      avatarUrl: z.string().nullable(),
      place: z.number().int().nullable(),
      status: raceHistoryItemSchema.shape.status,
      wpm: z.number().nullable(),
      accuracy: z.number().nullable(),
      verified: z.boolean(),
    }),
  ),
});
export type RaceResult = z.infer<typeof raceResultSchema>;

/** `GET /races/public`: open public rooms, for the lobby list. */
const raceFaceSchema = z.object({ name: z.string(), avatarUrl: z.string().nullable() });
export type RaceFace = z.infer<typeof raceFaceSchema>;

/** Faces shown per listed room. */
export const ROOM_FACES_MAX = 5;

export const publicRoomSummarySchema = z.object({
  /** Null for link-only rooms: they are listed, but only their invitation link opens them. */
  code: z.string().nullable(),
  visibility: z.enum(ROOM_VISIBILITIES),
  /** Empty for link-only rooms. */
  host: z.string(),
  hostAvatarUrl: z.string().nullable(),
  players: z.number().int(),
  maxPlayers: z.number().int(),
  state: z.enum(RACE_STATES),
  settings: raceSettingsSchema,
  /** Milliseconds until the race starts (the countdown is on); null while it waits for a second player. */
  startsInMs: z.number().int().nullable(),
  /** 0..1, how far the leader is, for a race under way (listed, but closed to joiners); else null. */
  progress: z.number().min(0).max(1).nullable(),
  /** Opened by Quick Join (listed as "Quick Join" rather than by its host). */
  quickJoin: z.boolean(),
  /** A few of the players (empty for link-only rooms). */
  faces: z.array(raceFaceSchema).max(ROOM_FACES_MAX),
});
export type PublicRoomSummary = z.infer<typeof publicRoomSummarySchema>;

/** `GET /races/live`: what is happening right now, for the lobby header. */
export const raceLiveStatsSchema = z.object({
  /** Players in public rooms and public races (they are already listed there). */
  faces: z.array(raceFaceSchema),
  /** Races counting down or running. Faces only for public races. */
  races: z.array(
    z.object({
      language: languageCodeSchema,
      visibility: z.enum(["PUBLIC", "PRIVATE", "MATCH"]),
      players: z.number().int(),
      /** Milliseconds since the start; null during the countdown. */
      elapsedMs: z.number().int().nullable(),
      faces: z.array(raceFaceSchema),
    }),
  ),
  /** Players waiting in open public rooms, per language. */
  waitingByLanguage: z.record(z.string(), z.number().int()),
  /** Signed-in players connected right now. */
  online: z.number().int(),
  /** Races counting down or running, and the players in them. */
  racing: z.object({ races: z.number().int(), players: z.number().int() }),
  /** Players waiting in open public rooms. */
  waiting: z.number().int(),
});
export type RaceLiveStats = z.infer<typeof raceLiveStatsSchema>;

const playedCountsSchema = z.object({
  today: z.number().int(),
  yesterday: z.number().int(),
  last7Days: z.number().int(),
  last30Days: z.number().int(),
});

/** `GET /races/played`: finished races per language (UTC days; today counts so far). */
export const racesPlayedSchema = z.object({
  total: playedCountsSchema,
  languages: z.array(playedCountsSchema.extend({ language: z.string() })),
});
export type RacesPlayed = z.infer<typeof racesPlayedSchema>;

export const RACE_ERROR_CODES = [
  "UNAUTHORIZED",
  "VALIDATION_FAILED",
  "NOT_FOUND",
  "ROOM_FULL",
  "INVALID_STATE",
  "FORBIDDEN",
  "RATE_LIMITED",
  "INVALID_PROGRESS",
  "INTERNAL_ERROR",
  /** The server is updating: races under way finish, new ones open again shortly. */
  "UNAVAILABLE",
] as const;
export type RaceErrorCode = (typeof RACE_ERROR_CODES)[number];

export type Ack<T> =
  { ok: true; data: T } | { ok: false; error: { code: RaceErrorCode; message: string } };

// --- Who's online --------------------------------------------------------------------------

export const PRESENCE_STATUSES = ["racing", "waiting", "lobby"] as const;
export type PresenceStatus = (typeof PRESENCE_STATUSES)[number];

/** The most players `GET /races/online` lists (racing first, then waiting, then in the lobby). */
export const PRESENCE_LIST_MAX = 120;

export const onlinePlayerSchema = z.object({
  username: z.string(),
  displayName: z.string(),
  avatarUrl: z.string().nullable(),
  guest: z.boolean(),
  /** Racing (countdown or race), waiting in a room, or in the lobby. */
  status: z.enum(PRESENCE_STATUSES),
  /** The room's language while racing or waiting. */
  language: languageCodeSchema.nullable(),
});
export type OnlinePlayer = z.infer<typeof onlinePlayerSchema>;

/** `GET /races/online`: everyone with the multiplayer pages open. */
export const onlinePlayersSchema = z.object({
  total: z.number().int().nonnegative(),
  players: z.array(onlinePlayerSchema),
});
export type OnlinePlayers = z.infer<typeof onlinePlayersSchema>;
