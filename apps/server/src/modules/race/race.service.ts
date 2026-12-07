import { randomInt } from "node:crypto";

import {
  buildTest,
  type createRoomSchema,
  createSeededRandom,
  DEFAULT_TEST_SETUP,
  graphemes,
  isFinalState,
  isLobbyState,
  MAX_SEED,
  RACE_LIMITS,
  rankRace,
  testSetupSchema,
  type updateSettingsSchema,
  type LanguageCode,
  type PublicRoomSummary,
  type RaceAssignment,
  type RaceSettings,
  type RoomState,
} from "@typinglab/shared";
import type { z } from "zod";

import { SocketError } from "../../sockets/events.js";
import { logger } from "../../utils/logger.js";
import { issueAttempt } from "../tests/tests.service.js";
import { RoomRegistry } from "./race.registry.js";
import { raceRepository } from "./race.repository.js";
import type { CompetitionResult } from "./race.results.js";
import { RaceRoom, type Player, type RaceText } from "./race.room.js";

/** Side effects towards connected clients; implemented by the socket layer. */
export interface RaceBroadcaster {
  state(state: RoomState): void;
  assignment(userId: string, assignment: RaceAssignment): void;
  progress(code: string, username: string, progress: number): void;
  /** Subscribes or unsubscribes all of a user's sockets to a room's broadcasts. */
  join(userId: string, code: string): void;
  leave(userId: string, code: string): void;
  /** The user's open socket ids (to mark a newly seated player connected). */
  socketsOf(userId: string): string[];
}

export interface RaceTimings {
  countdownMs: number;
  submissionGraceMs: number;
  lobbyReconnectMs: number;
  /** How long finished or cancelled rooms stay readable before removal. */
  closedRetentionMs: number;
  /** Lobbies with no activity for this long are cancelled. */
  idleLobbyMs: number;
}

export const DEFAULT_TIMINGS: RaceTimings = {
  countdownMs: RACE_LIMITS.countdownMs,
  submissionGraceMs: RACE_LIMITS.submissionGraceMs,
  lobbyReconnectMs: RACE_LIMITS.lobbyReconnectMs,
  closedRetentionMs: 5 * 60_000,
  idleLobbyMs: 30 * 60_000,
};

type CreateInput = z.output<typeof createRoomSchema>;

/**
 * The authoritative race server: it decides when countdowns and races start and end,
 * picks the text, issues each player's test, ranks the server-scored results and stores
 * them. Clients only ask (join, ready, start) and type.
 */
export class RaceService {
  readonly registry = new RoomRegistry();

  constructor(
    private readonly broadcast: RaceBroadcaster,
    private readonly timings: RaceTimings = DEFAULT_TIMINGS,
    private readonly now: () => number = Date.now,
  ) {}

  // --- Queries -------------------------------------------------------------------------------

  publicRooms(): PublicRoomSummary[] {
    return this.registry.publicRooms().map((room) => ({
      code: room.code,
      host: room.players.get(room.hostId)?.displayName ?? "",
      players: room.active().length,
      maxPlayers: room.maxPlayers,
      state: room.state,
      settings: room.settings,
    }));
  }

  /** A room's public state, for invitation links (null when gone). */
  roomState(code: string): RoomState | null {
    return this.registry.get(code)?.snapshot(this.now()) ?? null;
  }

  // --- Joining and leaving -------------------------------------------------------------------

  private async profile(userId: string) {
    const profile = await raceRepository.findProfile(userId);
    if (!profile) throw new SocketError("UNAUTHORIZED", "Your account can't race right now");
    return profile;
  }

  /** Leaving one room before entering another keeps "one room per player" true. */
  private async leaveCurrent(userId: string, except?: string): Promise<void> {
    const current = this.registry.roomOf(userId);
    if (current && current.code !== except) await this.leave(userId);
  }

  async create(userId: string, input: CreateInput): Promise<RoomState> {
    await this.leaveCurrent(userId);
    const profile = await this.profile(userId);
    const code = this.registry.newCode();
    const competitionId = await raceRepository.createCompetition({
      code,
      hostId: userId,
      visibility: input.visibility,
      settings: { ...input.settings, maxPlayers: input.maxPlayers },
    });
    const room = new RaceRoom(
      code,
      competitionId,
      input.visibility,
      input.maxPlayers,
      input.settings,
      profile,
      this.now(),
    );
    this.registry.add(room);
    this.seat(room, userId);
    return this.publish(room);
  }

  async join(userId: string, code: string): Promise<RoomState> {
    const room = this.registry.get(code);
    if (!room || isFinalState(room.state))
      throw new SocketError("NOT_FOUND", "No open room has that code");
    if (room.has(userId)) {
      // Already seated (another tab, or a reconnect): just resubscribe.
      this.seat(room, userId);
      this.resend(room, userId);
      return room.snapshot(this.now());
    }
    await this.leaveCurrent(userId, code);
    room.addPlayer(await this.profile(userId), this.now());
    this.seat(room, userId);
    room.syncReadiness(this.now());
    return this.publish(room);
  }

  async quick(userId: string, language: LanguageCode): Promise<RoomState> {
    const current = this.registry.roomOf(userId);
    if (current?.visibility === "PUBLIC" && isLobbyState(current.state)) {
      return current.snapshot(this.now());
    }
    const open = this.registry.findOpenPublic(language);
    if (open) return this.join(userId, open.code);
    return this.create(userId, {
      visibility: "PUBLIC",
      maxPlayers: 5,
      settings: { ...DEFAULT_SETTINGS, language },
    });
  }

  async leave(userId: string): Promise<null> {
    const room = this.registry.roomOf(userId);
    if (!room) return null;
    if (isFinalState(room.state)) {
      // The race is over and its record is final: just stop following the room.
      this.registry.unseat(userId, room.code);
      this.broadcast.leave(userId, room.code);
      return null;
    }
    const now = this.now();
    const racing = !isLobbyState(room.state);
    room.removePlayer(userId, now);
    this.registry.unseat(userId, room.code);
    this.broadcast.leave(userId, room.code);
    if (racing) {
      await raceRepository.markLeft(room.competitionId, userId, new Date(now));
    }
    await this.afterDeparture(room);
    return null;
  }

  /** What a departure means for the room: cancel, fall back, re-check readiness or finish. */
  private async afterDeparture(room: RaceRoom): Promise<void> {
    const now = this.now();
    const remaining = room.active().length;
    if (remaining === 0) {
      await this.cancel(room, "Everyone left");
      return;
    }
    if (room.state === "COUNTDOWN" && remaining < RACE_LIMITS.minPlayers) {
      this.clearTimer(room, "start");
      for (const player of room.players.values()) this.registry.untrackAttempt(player.attemptId);
      room.backToLobby(now);
      await raceRepository.removeParticipants(room.competitionId);
    } else if (isLobbyState(room.state)) {
      room.syncReadiness(now);
      this.maybeAutoStart(room);
    } else if (room.state === "IN_PROGRESS" && room.allSubmitted()) {
      await this.finish(room);
      return;
    }
    this.publish(room);
  }

  // --- Lobby actions -------------------------------------------------------------------------

  private seatedRoom(userId: string): RaceRoom {
    const room = this.registry.roomOf(userId);
    if (!room) throw new SocketError("NOT_FOUND", "You are not in a room");
    return room;
  }

  setReady(userId: string, ready: boolean): RoomState {
    const room = this.seatedRoom(userId);
    room.setReady(userId, ready, this.now());
    room.syncReadiness(this.now());
    this.maybeAutoStart(room);
    return this.publish(room);
  }

  async updateSettings(
    userId: string,
    patch: z.output<typeof updateSettingsSchema>,
  ): Promise<RoomState> {
    const room = this.seatedRoom(userId);
    if (room.hostId !== userId)
      throw new SocketError("FORBIDDEN", "Only the host can change settings");
    if (!isLobbyState(room.state)) throw new SocketError("INVALID_STATE", "The race has started");
    const maxPlayers = patch.maxPlayers ?? room.maxPlayers;
    if (maxPlayers < room.active().length) {
      throw new SocketError("VALIDATION_FAILED", "More players are already seated");
    }
    const changes = Object.fromEntries(
      Object.entries(patch.settings).filter(([, value]) => value !== undefined),
    ) as Partial<RaceSettings>;
    room.settings = { ...room.settings, ...changes };
    room.maxPlayers = maxPlayers;
    // New conditions: everyone confirms again.
    for (const player of room.active()) player.ready = false;
    room.syncReadiness(this.now());
    await raceRepository.updateSettings(room.competitionId, { ...room.settings, maxPlayers });
    return this.publish(room);
  }

  async start(userId: string): Promise<RoomState> {
    const room = this.seatedRoom(userId);
    if (room.hostId !== userId)
      throw new SocketError("FORBIDDEN", "Only the host can start the race");
    if (room.state !== "READY") {
      throw new SocketError("INVALID_STATE", "Everyone must be ready, with at least two players");
    }
    await this.startCountdown(room);
    return room.snapshot(this.now());
  }

  /** Public rooms have no one in charge: they start as soon as everyone is ready. */
  private maybeAutoStart(room: RaceRoom): void {
    if (room.visibility !== "PUBLIC" || room.state !== "READY") return;
    this.startCountdown(room).catch((error: unknown) => {
      this.fail(room, error);
    });
  }

  // --- The race --------------------------------------------------------------------------------

  /** Picks the text on the server: common words, or a random passage from the library. */
  private async chooseText(room: RaceRoom): Promise<Omit<RaceText, "expiresAt">> {
    const seed = randomInt(0, MAX_SEED + 1);
    const { settings } = room;
    let text: string;
    let passageId: string | null = null;
    const passage =
      settings.text === "passage"
        ? await raceRepository.randomPassage(settings.language, (count) =>
            Math.floor(createSeededRandom(seed)() * count),
          )
        : null;
    if (passage) {
      text = passage.content;
      passageId = passage.id;
    } else {
      const words = {
        ...DEFAULT_TEST_SETUP,
        mode: "words" as const,
        wordCount: settings.wordCount,
      };
      text = buildTest({ ...words, language: settings.language }, seed).engine.text;
    }
    const setup = testSetupSchema.parse({
      ...DEFAULT_TEST_SETUP,
      mode: "custom",
      customText: text,
      language: settings.language,
      timeLimitSeconds: settings.timeLimitSeconds,
    });
    return { seed, setup, passageId, length: graphemes(setup.customText.trim()).length };
  }

  private async startCountdown(room: RaceRoom): Promise<void> {
    const now = this.now();
    room.moveTo("COUNTDOWN", now);
    room.countdownStartedAt = now;
    room.startsAt = now + this.timings.countdownMs;
    room.endsAt = room.startsAt + room.settings.timeLimitSeconds * 1000;
    this.publish(room);

    const text = await this.chooseText(room);
    const players = room.active();
    // Each player gets their own attempt for the same text; the countdown covers issuing.
    const issued = await Promise.all(
      players.map((player) =>
        issueAttempt(
          player.userId,
          text.setup,
          text.seed,
          { context: "COMPETITION", ...(text.passageId && { passageId: text.passageId }) },
          new Date(now),
          this.timings.countdownMs + this.timings.submissionGraceMs,
        ),
      ),
    );
    if (room.state !== "COUNTDOWN") return; // everyone left while the tests were issued
    room.text = { ...text, expiresAt: issued[0]?.expiresAt ?? new Date(now).toISOString() };
    players.forEach((player, index) => {
      const attempt = issued[index];
      if (!attempt) return;
      player.attemptId = attempt.attemptId;
      this.registry.trackAttempt(attempt.attemptId, room.code);
      this.sendAssignment(room, player);
    });
    await raceRepository.addParticipants(
      room.competitionId,
      players.map((player) => player.userId),
      room.hostId,
    );

    this.schedule(room, "start", room.startsAt - this.now(), () => this.beginRace(room));
  }

  private sendAssignment(room: RaceRoom, player: Player): void {
    if (!room.text || !player.attemptId || room.startsAt === null || room.endsAt === null) return;
    this.broadcast.assignment(player.userId, {
      code: room.code,
      attemptId: player.attemptId,
      seed: room.text.seed,
      setup: room.text.setup,
      expiresAt: room.text.expiresAt,
      startsAt: room.startsAt,
      endsAt: room.endsAt,
    });
  }

  private async beginRace(room: RaceRoom): Promise<void> {
    if (room.state !== "COUNTDOWN") return;
    room.moveTo("IN_PROGRESS", this.now());
    await raceRepository.markStarted(room.competitionId, new Date(room.startsAt ?? this.now()));
    this.publish(room);
    const deadline = (room.endsAt ?? this.now()) + this.timings.submissionGraceMs - this.now();
    this.schedule(room, "end", deadline, () => this.finish(room));
  }

  /** Live progress bars. Display only: clamped, never decreasing, never used for results. */
  progress(userId: string, chars: number): void {
    const room = this.registry.roomOf(userId);
    const player = room?.players.get(userId);
    if (!room || !player || room.state !== "IN_PROGRESS" || !room.text) return;
    const next = Math.min(room.text.length, Math.max(player.chars, chars));
    if (next === player.chars) return;
    player.chars = next;
    this.broadcast.progress(room.code, player.username, next / room.text.length);
  }

  /** A server-scored result from the regular submission endpoint. */
  async recordResult(result: CompetitionResult): Promise<void> {
    const room = this.registry.roomOfAttempt(result.attemptId);
    const player = room?.players.get(result.userId);
    if (!room || player?.attemptId !== result.attemptId) return;
    if (room.state !== "IN_PROGRESS") return; // too late (or never started): stays a plain test
    player.result = {
      wpm: result.wpm,
      accuracy: result.accuracy,
      correctChars: result.correctChars,
      completed: result.completed,
      verified: result.verified,
    };
    if (result.completed && room.text) player.chars = room.text.length;
    if (room.allSubmitted()) await this.finish(room);
    else this.publish(room);
  }

  private async finish(room: RaceRoom): Promise<void> {
    if (room.state !== "IN_PROGRESS") return;
    const now = this.now();
    room.clearTimers();
    room.moveTo("FINISHED", now);
    room.standings = rankRace(
      [...room.players.values()].map((player) => ({
        key: player.userId,
        result: player.result,
        left: player.left,
      })),
    );
    await raceRepository.finish(
      room.competitionId,
      new Date(now),
      room.standings.map((standing) => ({
        ...standing,
        userId: standing.key,
        attemptId: room.players.get(standing.key)?.attemptId ?? null,
      })),
    );
    this.publish(room);
  }

  private async cancel(room: RaceRoom, reason: string): Promise<void> {
    if (isFinalState(room.state)) return;
    const now = this.now();
    room.clearTimers();
    room.moveTo("CANCELLED", now);
    room.reason = reason;
    await raceRepository.cancel(room.competitionId, new Date(now));
    this.publish(room);
  }

  // --- Connections -----------------------------------------------------------------------------

  /** A new socket for a user: resubscribe it to their room and bring it up to date. */
  connected(userId: string, socketId: string): void {
    const room = this.registry.roomOf(userId);
    const player = room?.players.get(userId);
    if (!room || !player) return;
    player.sockets.add(socketId);
    const wasAway = player.disconnectedAt !== null;
    player.disconnectedAt = null;
    this.clearTimer(room, `away:${userId}`);
    this.broadcast.join(userId, room.code);
    this.resend(room, userId);
    if (wasAway) this.publish(room);
  }

  /**
   * A socket closed. When it was the user's last one, the player shows as disconnected;
   * in the lobby they lose their seat if they don't come back in time. During a race they
   * keep it: results arrive over HTTP, so a dropped socket doesn't cost the race.
   */
  disconnected(userId: string, socketId: string): void {
    const room = this.registry.roomOf(userId);
    const player = room?.players.get(userId);
    if (!room || !player) return;
    player.sockets.delete(socketId);
    if (player.sockets.size > 0) return;
    player.disconnectedAt = this.now();
    if (isLobbyState(room.state) || room.state === "COUNTDOWN") {
      this.schedule(room, `away:${userId}`, this.timings.lobbyReconnectMs, async () => {
        if (room.players.get(userId)?.sockets.size === 0 && room.has(userId)) {
          await this.leave(userId);
        }
      });
    }
    this.publish(room);
  }

  private resend(room: RaceRoom, userId: string): void {
    const player = room.players.get(userId);
    this.broadcast.state(room.snapshot(this.now()));
    if (player && (room.state === "COUNTDOWN" || room.state === "IN_PROGRESS")) {
      this.sendAssignment(room, player);
    }
  }

  // --- Housekeeping ----------------------------------------------------------------------------

  /** Cancels idle lobbies and drops closed rooms after their retention. Runs periodically. */
  async sweep(): Promise<void> {
    const now = this.now();
    for (const room of this.registry.all()) {
      if (room.closedAt !== null) {
        if (now - room.closedAt >= this.timings.closedRetentionMs) this.registry.remove(room);
        continue;
      }
      const nobodyHere = room.active().every((player) => player.sockets.size === 0);
      if (
        isLobbyState(room.state) &&
        (nobodyHere || now - room.touchedAt >= this.timings.idleLobbyMs)
      ) {
        if (nobodyHere && now - room.touchedAt < this.timings.lobbyReconnectMs) continue;
        await this.cancel(room, "The room was idle");
      }
    }
  }

  /** Server shutdown: cancel everything still open so no record is left dangling. */
  async shutdown(): Promise<void> {
    for (const room of this.registry.all()) {
      await this.cancel(room, "The server restarted").catch(() => undefined);
      room.clearTimers();
    }
  }

  // --- Helpers ---------------------------------------------------------------------------------

  private seat(room: RaceRoom, userId: string): void {
    this.registry.seat(userId, room.code);
    const player = room.players.get(userId);
    if (player) {
      for (const socketId of this.broadcast.socketsOf(userId)) player.sockets.add(socketId);
      if (player.sockets.size > 0) {
        player.disconnectedAt = null;
        this.clearTimer(room, `away:${userId}`);
      }
    }
    this.broadcast.join(userId, room.code);
  }

  private publish(room: RaceRoom): RoomState {
    const state = room.snapshot(this.now());
    this.broadcast.state(state);
    return state;
  }

  private clearTimer(room: RaceRoom, name: string): void {
    const timer = room.timers.get(name);
    if (timer) clearTimeout(timer);
    room.timers.delete(name);
  }

  /** Server-side timers; a failing callback cancels the room instead of crashing. */
  private schedule(room: RaceRoom, name: string, delayMs: number, run: () => unknown): void {
    this.clearTimer(room, name);
    const timer = setTimeout(
      () => {
        room.timers.delete(name);
        Promise.resolve(run()).catch((error: unknown) => {
          this.fail(room, error);
        });
      },
      Math.max(0, delayMs),
    );
    timer.unref();
    room.timers.set(name, timer);
  }

  private fail(room: RaceRoom, error: unknown): void {
    logger.error("Race room failed", {
      code: room.code,
      error: error instanceof Error ? (error.stack ?? error.message) : String(error),
    });
    void this.cancel(room, "Something went wrong").catch(() => undefined);
  }
}

const DEFAULT_SETTINGS: RaceSettings = {
  language: "en",
  text: "words",
  wordCount: 30,
  timeLimitSeconds: 120,
};
