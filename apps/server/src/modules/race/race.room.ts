import {
  canTransition,
  isLobbyState,
  livePositions,
  RACE_LIMITS,
  rankRace,
  transition,
  isFinalState,
  type LiveStanding,
  type PassageSource,
  type RaceCharacter,
  type RaceSkin,
  type RaceEffect,
  type RacePlayer,
  type RaceSettings,
  type RaceState,
  type RaceStanding,
  type RoomState,
  type RoomStartMode,
  type RoomVisibility,
  type EngineConfig,
  type TestSetup,
} from "@typinglab/shared";

import { SocketError } from "../../sockets/events.js";
import type { LiveStats, LiveTracker } from "./race.live.js";
import type { PaceTracker, VirtualRacer } from "./race.virtual.js";

/**
 * One race room: players, readiness, host and the lifecycle state. Pure domain logic with
 * no I/O, so every rule is testable without sockets or a database. The service decides
 * when to call these methods and performs the side effects.
 */

export interface PlayerProfile {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  character: RaceCharacter;
  /** Always one the player has unlocked (checked when the profile is read). */
  skin: RaceSkin;
  effect: RaceEffect;
  /** Racing without an account. */
  guest: boolean;
}

export interface PlayerResult {
  wpm: number;
  accuracy: number;
  correctChars: number;
  completed: boolean;
  verified: boolean;
  durationMs: number;
}

export interface Player extends PlayerProfile {
  ready: boolean;
  /** Connected sockets (several tabs are allowed). */
  sockets: Set<string>;
  disconnectedAt: number | null;
  joinedAt: number;
  /** Left after the countdown began: kept for the standings, never seated again. */
  left: boolean;
  /** The server's replay of this player's keystrokes, from the countdown on. */
  live: LiveTracker | null;
  attemptId: string | null;
  result: PlayerResult | null;
  /** Characters typed at each second of the race (sampled from the live replay). */
  trace: number[];
  /** Server time of the last batch with new keystrokes (inactive racers are removed). */
  lastInputAt: number | null;
  /** Knockout: when the server knocked this racer out; null while still in. */
  knockedOutAt: number | null;
  /** A bot or a ghost (race.virtual.ts); null for people. */
  virtual: VirtualRacer | null;
  /** A virtual racer's place on its timeline, once the race text is known. */
  pace: PaceTracker | null;
}

/** Where a racer is: from their validated keystrokes, or a virtual racer's timeline. */
function tracker(player: Player): {
  count: number;
  stats(): LiveStats;
  typedChars(): number;
  correctChars(): number;
} | null {
  return player.live ?? player.pace;
}

export interface RaceText {
  seed: number;
  setup: TestSetup;
  engine: EngineConfig;
  length: number;
  passageId: string | null;
  /** The library passage's title and credit (passage races only). */
  source: PassageSource | null;
  expiresAt: string;
}

export class RaceRoom {
  state: RaceState = "WAITING";
  /** Who starts the race (ROOM_START_MODES). */
  startMode: RoomStartMode = "auto";
  /** Opened by Quick Join (see RoomState.quickJoin). */
  quickJoin = false;
  /** A race against ghosts (RoomState.practice): nobody else can join. */
  practice = false;
  /** A ghost race against a chosen player: their username (for "race again"). */
  ghostOf: string | null = null;
  /** A tournament match: which tournament and round (shown instead of "Ranked race"). */
  tournament: { slug: string; name: string; round: number } | null = null;
  hostId: string;
  readonly players = new Map<string, Player>();
  countdownStartedAt: number | null = null;
  startsAt: number | null = null;
  /** Knockout: the last time someone was knocked out (or the start). */
  lastKnockoutAt: number | null = null;
  endsAt: number | null = null;
  text: RaceText | null = null;
  /** The text picked while the room waits, shown to everyone and used by the race. */
  pendingText: Omit<RaceText, "expiresAt"> | null = null;
  /** Bumped whenever the pending text is invalidated (a settings change), so a late pick is dropped. */
  textVersion = 0;
  standings: RaceStanding[] | null = null;
  /** Ranked races, once rated: each player's rating after the race and the change. */
  ratings = new Map<string, { after: number; delta: number }>();
  /** After the race: each player's finished races in total, and achievements unlocked. */
  raceCounts = new Map<string, number>();
  /** After the race: each person's earlier best and win streak (RacePlayer.history). */
  history = new Map<string, { previousBest: number | null; winStreak: number }>();
  unlocked = new Map<string, { code: string; name: string }[]>();
  reason: string | null = null;
  /** Joining closes this long before the start (`RaceTimings.lateJoinCutoffMs`). */
  lateJoinCutoffMs: number = RACE_LIMITS.lateJoinCutoffMs;
  /** Players whose test is being issued right now (late joiners during the countdown). */
  readonly issuing = new Set<string>();
  /** After the race: the room opened to race again with the same settings. */
  nextCode: string | null = null;
  /** Last activity, for the idle-room sweep. */
  touchedAt: number;
  /** Time the room reached a final state, for removal from the registry. */
  closedAt: number | null = null;
  readonly timers = new Map<string, NodeJS.Timeout>();

  constructor(
    readonly code: string,
    readonly competitionId: string,
    readonly visibility: RoomVisibility,
    public maxPlayers: number,
    public settings: RaceSettings,
    host: PlayerProfile,
    now: number,
  ) {
    this.hostId = host.userId;
    this.touchedAt = now;
    this.players.set(host.userId, this.newPlayer(host, now));
  }

  private newPlayer(profile: PlayerProfile, now: number): Player {
    return {
      ...profile,
      ready: false,
      sockets: new Set(),
      disconnectedAt: null,
      joinedAt: now,
      left: false,
      live: null,
      attemptId: null,
      result: null,
      trace: [],
      lastInputAt: null,
      knockedOutAt: null,
      virtual: null,
      pace: null,
    };
  }

  /** Seats a bot or a ghost: always ready, never host. */
  addVirtual(profile: PlayerProfile, racer: VirtualRacer, now: number): Player {
    const player = { ...this.newPlayer(profile, now), virtual: racer, ready: true };
    this.players.set(profile.userId, player);
    this.touchedAt = now;
    return player;
  }

  /** The people still taking part (not bots or ghosts). */
  humans(): Player[] {
    return this.active().filter((player) => player.virtual === null);
  }

  /** Virtual racers seated in the room. */
  virtuals(): Player[] {
    return this.active().filter((player) => player.virtual !== null);
  }

  /** Players still taking part (not left). */
  active(): Player[] {
    return [...this.players.values()].filter((player) => !player.left);
  }

  has(userId: string): boolean {
    return this.players.get(userId)?.left === false;
  }

  isFull(): boolean {
    return this.active().length >= this.maxPlayers;
  }

  /** Moves to `to`, or throws INVALID_STATE. */
  moveTo(to: RaceState, now: number): void {
    if (!canTransition(this.state, to)) {
      throw new SocketError("INVALID_STATE", `The room can't go from ${this.state} to ${to}`);
    }
    this.state = transition(this.state, to);
    this.touchedAt = now;
    if (to === "FINISHED" || to === "CANCELLED") this.closedAt = now;
  }

  /**
   * Whether a player can still join: in the lobby, or during the countdown until shortly
   * before the start (they get the same text and start with everyone). Matched races are
   * closed to anyone else.
   */
  isOpen(now: number): boolean {
    if (this.practice) return false;
    if (isLobbyState(this.state)) return true;
    return (
      this.visibility !== "MATCH" &&
      this.state === "COUNTDOWN" &&
      this.startsAt !== null &&
      this.startsAt - now > this.lateJoinCutoffMs
    );
  }

  /** `invited`: placed by matchmaking (the only way into a MATCH room). */
  addPlayer(profile: PlayerProfile, now: number, invited = false): Player {
    if (this.visibility === "MATCH" && !invited) {
      throw new SocketError("FORBIDDEN", "This race was arranged by matchmaking");
    }
    if (!this.isOpen(now)) {
      throw new SocketError("INVALID_STATE", "This race has already started");
    }
    if (this.isFull()) throw new SocketError("ROOM_FULL", "This room is full");
    const player = this.newPlayer(profile, now);
    // Joining during the countdown: there is no lobby left to get ready in.
    if (this.state === "COUNTDOWN") player.ready = true;
    this.players.set(profile.userId, player);
    this.touchedAt = now;
    return player;
  }

  /**
   * Removes a player. Before the countdown they simply go; afterwards they stay listed as
   * LEFT so the standings and the stored participants stay complete.
   */
  removePlayer(userId: string, now: number): void {
    const player = this.players.get(userId);
    if (!player) return;
    if (isLobbyState(this.state)) this.players.delete(userId);
    else player.left = true;
    player.sockets.clear();
    this.touchedAt = now;
    if (this.hostId === userId) this.migrateHost();
  }

  /**
   * A racer whose result is in steps away mid-race (to the lobby or another room): they
   * stay in the standings with their result, just no longer connected here.
   */
  release(userId: string, now: number): void {
    const player = this.players.get(userId);
    if (!player) return;
    player.sockets.clear();
    this.touchedAt = now;
    if (this.hostId === userId) this.migrateHost();
  }

  /** The longest-seated connected player becomes host (any active player if none are). */
  private migrateHost(): void {
    const candidates = this.humans().sort((a, b) => a.joinedAt - b.joinedAt);
    const next = candidates.find((player) => player.sockets.size > 0) ?? candidates[0];
    if (next) this.hostId = next.userId;
  }

  /**
   * The countdown fell through (too few players left): back to WAITING with everyone unready.
   * Players who left during the countdown never raced, so they are dropped entirely.
   */
  backToLobby(now: number): void {
    this.moveTo("WAITING", now);
    this.countdownStartedAt = this.startsAt = this.endsAt = this.lastKnockoutAt = null;
    this.text = null;
    for (const [userId, player] of this.players) {
      if (player.left) {
        this.players.delete(userId);
        continue;
      }
      player.ready = false;
      player.attemptId = null;
      player.live = null;
    }
  }

  setReady(userId: string, ready: boolean, now: number): void {
    if (!isLobbyState(this.state)) {
      throw new SocketError("INVALID_STATE", "Readiness can only change before the countdown");
    }
    const player = this.players.get(userId);
    if (!player) throw new SocketError("NOT_FOUND", "You are not in this room");
    player.ready = ready;
    this.touchedAt = now;
  }

  /** Everyone present and ready, and enough of them: WAITING ⇄ READY. */
  allReady(): boolean {
    const active = this.active();
    return active.length >= RACE_LIMITS.minPlayers && active.every((player) => player.ready);
  }

  /** Enough players to race (ready or not): the countdown starts. */
  canStart(): boolean {
    return isLobbyState(this.state) && this.active().length >= RACE_LIMITS.minPlayers;
  }

  /** Keeps WAITING/READY in step with the players. Returns true when the state changed. */
  syncReadiness(now: number): boolean {
    if (this.state === "WAITING" && this.allReady()) {
      this.moveTo("READY", now);
      return true;
    }
    if (this.state === "READY" && !this.allReady()) {
      this.moveTo("WAITING", now);
      return true;
    }
    return false;
  }

  /**
   * Records each racer's characters typed right for every second up to `now` (the speed
   * chart): wrong words mashed at speed don't draw a fast line.
   * Racers who completed the text stop at the second they finished.
   */
  sampleTraces(now: number): void {
    if (this.startsAt === null || now < this.startsAt) return;
    const second = Math.floor((now - this.startsAt) / 1000);
    for (const player of this.players.values()) {
      const live = tracker(player);
      if (!live || player.left) continue;
      const done = live.stats().finished && player.trace.length > 0;
      if (done && player.trace.at(-1) === live.correctChars()) continue;
      const chars = live.correctChars();
      while (player.trace.length <= second) player.trace.push(chars);
    }
  }

  /** Everyone still racing has a result, so the race can end before the time limit. */
  allSubmitted(): boolean {
    const racing = this.active();
    // A knocked-out racer is done: the race doesn't wait for their submission.
    return (
      racing.length > 0 &&
      racing.every((player) => player.result !== null || player.knockedOutAt !== null)
    );
  }

  clearTimers(): void {
    for (const timer of this.timers.values()) clearTimeout(timer);
    this.timers.clear();
  }

  /** Live progress, speed and position of everyone who raced (from validated keystrokes). */
  liveStandings(): LiveStanding[] {
    const stats = [...this.players.values()].map((player) => ({
      player,
      stats: tracker(player)?.stats() ?? null,
    }));
    const positions = livePositions(
      stats
        // Ranked once they've typed something; before that nobody leads.
        .filter(
          ({ player, stats: live }) =>
            live && !player.left && !live.rejected && (tracker(player)?.count ?? 0) > 0,
        )
        .map(({ player, stats: live }) => ({
          key: player.userId,
          progress: live?.progress ?? 0,
          wpm: live?.wpm ?? 0,
          finishedAt: live?.finishedAt ?? null,
        })),
    );
    return stats.map(({ player, stats: live }) => ({
      username: player.username,
      progress: live?.progress ?? 0,
      typed: live?.typed ?? 0,
      wpm: live?.wpm ?? 0,
      accuracy: live?.accuracy ?? 100,
      finished: live?.finished ?? false,
      position: positions.get(player.userId) ?? null,
      rejected: live?.rejected ?? false,
    }));
  }

  /**
   * While racing: the places of those already through, so a finisher sees where they stand
   * at once (later finishers may still move them down). Racers without a result stay
   * unplaced, and so does a run that didn't count as finishing: anyone still racing can
   * still pass it, so it can't hold a place (let alone 1st) yet. The final standings
   * replace this when the race ends.
   */
  private provisionalStandings(): RaceStanding[] {
    if (this.state !== "IN_PROGRESS") return [];
    return rankRace(
      [...this.players.values()]
        .filter((player) => player.result?.completed === true && !player.left)
        .map((player) => ({
          key: player.userId,
          result: player.result,
          left: false,
          cleanChars: player.live?.cleanChars ?? null,
          outAt: player.knockedOutAt,
        })),
      this.settings.mode,
    );
  }

  snapshot(now: number): RoomState {
    const standings = new Map(
      (this.standings ?? this.provisionalStandings()).map((standing) => [standing.key, standing]),
    );
    const live = new Map(this.liveStandings().map((entry) => [entry.username, entry]));
    const players: RacePlayer[] = [...this.players.values()]
      .sort((a, b) => a.joinedAt - b.joinedAt)
      .map((player) => {
        const standing = standings.get(player.userId);
        const current = live.get(player.username);
        return {
          username: player.username,
          displayName: player.displayName,
          avatarUrl: player.avatarUrl,
          character: player.character,
          skin: player.skin,
          effect: player.effect,
          isHost: player.userId === this.hostId,
          guest: player.guest,
          virtual: player.virtual && { kind: player.virtual.kind, label: player.virtual.label },
          history: this.history.get(player.userId) ?? null,
          ready: player.ready,
          connected: player.virtual !== null || player.sockets.size > 0,
          progress: current?.progress ?? 0,
          typed: current?.typed ?? 0,
          wpm: current?.wpm ?? 0,
          accuracy: current?.accuracy ?? 100,
          finished: current?.finished ?? false,
          position: current?.position ?? null,
          rejected: current?.rejected ?? false,
          // Sudden death: made a mistake (their run counts up to it).
          out:
            player.knockedOutAt !== null ||
            (this.settings.mode === "sudden-death" && (player.live?.cleanChars ?? null) !== null),
          result: player.result && {
            wpm: player.result.wpm,
            accuracy: player.result.accuracy,
            completed: player.result.completed,
            verified: player.result.verified,
            durationMs: player.result.durationMs,
          },
          // A racer's chart is complete once their result is in (or the race is over).
          trace:
            (this.state === "FINISHED" || player.result !== null) && player.trace.length > 0
              ? player.trace
              : null,
          races: this.raceCounts.get(player.userId) ?? null,
          achievements: this.unlocked.get(player.userId) ?? [],
          place: standing?.place ?? null,
          outcome: standing?.outcome ?? (player.left ? "LEFT" : null),
          rating: this.ratings.get(player.userId) ?? null,
        };
      });
    return {
      code: this.code,
      competitionId: this.competitionId,
      visibility: this.visibility,
      startMode: this.startMode,
      quickJoin: this.quickJoin,
      practice: this.practice,
      tournament: this.tournament,
      state: this.state,
      maxPlayers: this.maxPlayers,
      settings: this.settings,
      players,
      serverTime: now,
      countdownStartedAt: this.countdownStartedAt,
      startsAt: this.startsAt,
      endsAt: this.endsAt,
      reason: this.reason,
      nextCode: this.nextCode,
      preview: this.visibility === "MATCH" ? null : (this.pendingText?.setup.customText ?? null),
      text: this.text?.setup.customText ?? null,
      // Named once the race is over: a quote's source is part of the reveal.
      source: isFinalState(this.state) ? (this.text?.source ?? null) : null,
    };
  }
}
