/**
 * Typed Socket.IO contract. Both `socket.io` (server) and `socket.io-client`
 * are parameterised with these maps so event names and payloads cannot drift.
 * Client payloads are untrusted: the server validates each one with the schema
 * of the same name in `contracts/race.ts` before acting on it.
 */
import type { TournamentMatchEvent } from "./tournaments.js";
import type { LanguageCode } from "../constants/typing.js";
import type {
  Ack,
  CreateRoomRequest,
  GhostRaceRequest,
  ProgressAck,
  QueueEnded,
  QueueMatched,
  QueueStatus,
  RaceAssignment,
  RaceEmote,
  RaceEmoteEvent,
  OnlineFriend,
  RoomInviteEvent,
  RaceProgressBatch,
  RaceSettings,
  RaceStandingsEvent,
  RoomState,
} from "./race.js";

export interface TimeSyncPing {
  /** Client clock (ms since epoch) when the ping was sent. */
  clientSentAt: number;
}

export interface TimeSyncPong {
  clientSentAt: number;
  /** Server clock (ms since epoch) when the ping was handled. */
  serverTime: number;
}

export interface ServerToClientEvents {
  "session:ready": (payload: {
    socketId: string;
    serverTime: number;
    /** False for visitors: they can sync clocks and browse but not race. */
    signedIn: boolean;
  }) => void;
  /** The access token behind this connection expired: refresh and reconnect. */
  "session:expired": () => void;
  /**
   * The server is about to restart (a deploy): races under way finish, new races and
   * searches are refused until it's back. `until` is the latest it will wait (server clock).
   */
  "server:draining": (payload: { until: number }) => void;
  /** Someone in the room sent a reaction. */
  "room:emote": (event: RaceEmoteEvent) => void;
  /** Your next tournament race is ready (join it now: its countdown is running). */
  "tournament:match": (event: TournamentMatchEvent) => void;
  /** A friend invited you to their room. */
  "room:invited": (event: RoomInviteEvent) => void;
  /** The whole room, after every change. */
  "room:state": (state: RoomState) => void;
  /** This player's issued test, at the countdown and again after a reconnect. */
  "race:assignment": (assignment: RaceAssignment) => void;
  /** Live standings from validated keystrokes, at most twice a second and only on change. */
  "race:standings": (event: RaceStandingsEvent) => void;
  /** This player was taken out of a race (typed nothing for too long); the result isn't saved. */
  "room:removed": (removed: { code: string; reason: "inactive" }) => void;
  /** Matchmaking: the search status, every second while searching. */
  "queue:status": (status: QueueStatus) => void;
  /** Matchmaking found opponents: the race room to open (its countdown has begun). */
  "queue:matched": (match: QueueMatched) => void;
  /** Matchmaking stopped without a match. */
  "queue:ended": (ended: QueueEnded) => void;
}

type Acked<P, T> = (payload: P, ack: (result: Ack<T>) => void) => void;

export interface ClientToServerEvents {
  /** NTP-style clock sync used to align race countdowns across clients. */
  "time:ping": (payload: TimeSyncPing, ack: (pong: TimeSyncPong) => void) => void;
  "room:create": Acked<CreateRoomRequest, RoomState>;
  "room:join": Acked<{ code: string }, RoomState>;
  /** Joins an open public room with space in the language, or opens one. */
  "room:quick": Acked<{ language?: LanguageCode }, RoomState>;
  /** A race on your own against past runs: your best and the week's fastest, or a player's. */
  "room:ghost": Acked<GhostRaceRequest, RoomState>;
  /**
   * Watch a room without taking part (anyone, signed in or not): its updates follow until
   * `room:unwatch`. Not for practice rooms (a ghost race is one player's own).
   */
  "room:watch": Acked<{ code: string }, RoomState>;
  "room:unwatch": Acked<{ code: string }, null>;
  /** Invite an online friend to your room (while it is taking players). */
  "room:invite": Acked<{ username: string }, null>;
  /** Your friends who are online, with the room each is in. */
  "friends:online": Acked<Record<string, never>, OnlineFriend[]>;
  /** A reaction to the room (rate-limited). */
  "room:emote": Acked<{ emote: RaceEmote }, null>;
  "room:leave": Acked<Record<string, never>, null>;
  "room:ready": Acked<{ ready: boolean }, RoomState>;
  /** Host only, in a room that waits for its host, once two players are in. */
  "room:start": Acked<Record<string, never>, RoomState>;
  /** Host only, before the countdown. */
  "room:settings": Acked<{ settings: Partial<RaceSettings>; maxPlayers?: number }, RoomState>;
  /**
   * After a race: race again. Private rooms reopen with the same settings (everyone from
   * the race can follow); public rooms join the next public race; matched races can't.
   */
  "room:rematch": Acked<Record<string, never>, RoomState>;
  /** New keystrokes since the last acknowledged batch (about 4 per second while racing). */
  "race:progress": Acked<RaceProgressBatch, ProgressAck>;
  /** Quick match: search for opponents of similar skill. Idempotent while searching. */
  "queue:join": Acked<{ language?: LanguageCode }, QueueStatus>;
  "queue:leave": Acked<Record<string, never>, null>;
  /** The host's room searches for a ranked race together (see MatchmakingService). */
  "queue:party": Acked<Record<string, never>, QueueStatus>;
}
