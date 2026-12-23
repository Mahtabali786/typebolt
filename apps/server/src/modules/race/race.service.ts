import { randomInt } from "node:crypto";

import {
  LANGUAGES,
  buildTest,
  type createRoomSchema,
  createSeededRandom,
  DEFAULT_TEST_SETUP,
  graphemes,
  isFinalState,
  isLobbyState,
  type OnlineFriend,
  type RoomInviteEvent,
  type TournamentMatchEvent,
  finishedFairly,
  MAX_SEED,
  PRESENCE_LIST_MAX,
  ROOM_FACES_MAX,
  RACE_LIMITS,
  rankRace,
  testSetupSchema,
  type updateSettingsSchema,
  type EngineEvent,
  type LanguageCode,
  type LiveRoom,
  type ProgressAck,
  type PublicRoomSummary,
  type RaceAssignment,
  type RaceLiveStats,
  type RaceEmote,
  type RaceEmoteEvent,
  type RaceSettings,
  type RaceStandingsEvent,
  type OnlinePlayers,
  type PresenceStatus,
  type RaceFace,
  type RoomStartMode,
  type RoomState,
} from "@typinglab/shared";
import type { z } from "zod";

import { SocketError } from "../../sockets/events.js";
import { HttpError } from "../../utils/http-error.js";
import { logger } from "../../utils/logger.js";
import { awardForRace } from "../achievements/achievements.engine.js";
import { findActiveSeason, rateCompetition } from "../rating/rating.service.js";
import { blockedPairKeys } from "../social/social.service.js";
import { findVisibleUser } from "../users/users.service.js";
import { ghostAttemptOf } from "./race.ghosts.js";
import { issueAttempt } from "../tests/tests.service.js";
import { RoomRegistry } from "./race.registry.js";
import { raceRepository } from "./race.repository.js";
import { LiveTracker } from "./race.live.js";
import type { CompetitionResult, SubmissionCheck } from "./race.results.js";
import { RaceRoom, type Player, type RaceText } from "./race.room.js";
import {
  botProfile,
  BOT_RANGE,
  botSpeeds,
  botTimeline,
  ghostProfile,
  ghostTimeline,
  PaceTracker,
  virtualRandom,
} from "./race.virtual.js";

/** Side effects towards connected clients; implemented by the socket layer. */
export interface RaceBroadcaster {
  state(state: RoomState): void;
  assignment(userId: string, assignment: RaceAssignment): void;
  /** A player's tournament race is ready (all their tabs). */
  tournamentMatch(userId: string, event: TournamentMatchEvent): void;
  /** An invitation for one player (all their tabs). */
  invited(userId: string, event: RoomInviteEvent): void;
  /** Live standings for a room (throttled by the service). */
  standings(event: RaceStandingsEvent): void;
  /** Subscribes or unsubscribes all of a user's sockets to a room's broadcasts. */
  join(userId: string, code: string): void;
  leave(userId: string, code: string): void;
  /** The user's open socket ids (to mark a newly seated player connected). */
  socketsOf(userId: string): string[];
  /** Signed-in users with at least one open socket. */
  online(): number;
  /** Their ids (the lobby's "who's online" list). */
  onlineUsers(): string[];
  /** Tells a player they were taken out of a race. */
  removed(userId: string, code: string, reason: "inactive"): void;
  /** Tells everyone connected that the server is about to restart. */
  draining(until: number): void;
  /** A reaction to everyone in a room. */
  emote(event: RaceEmoteEvent): void;
}

/** Shown when a race can't start because the server is about to restart. */
const DRAIN_MESSAGE = "TypeBolt is updating. New races open again in a minute or two.";

export interface RaceTimings {
  countdownMs: number;
  submissionGraceMs: number;
  lobbyReconnectMs: number;
  /** How long finished or cancelled rooms stay readable before removal. */
  closedRetentionMs: number;
  /** Lobbies with no activity for this long are cancelled. */
  idleLobbyMs: number;
  /** Interval of the live standings broadcast. */
  standingsIntervalMs: number;
  /** Joining during the countdown closes this long before the start. */
  lateJoinCutoffMs: number;
  /** Tests only: end races after this long instead of the configured time limit. */
  raceMsOverride?: number;
  /** The countdown of rooms that start on their own (Quick Join): time for others to join. */
  quickJoinWindowMs: number;
  /** Racers who type nothing for this long are removed from the race. */
  inactiveMs: number;
  /**
   * A Quick Join room still alone after about this long gets its first bot (somewhere
   * between 60% and 140% of it, so it never feels like a fixed timer).
   */
  botFillMs: number;
  /** The rest of the bots arrive one by one, this far apart (a random gap in the range). */
  botGapMs: readonly [number, number];
  /** Tests only: exactly this many bots instead of a random 1 to 6. */
  botCountOverride?: number;
  /** Knockout rooms: how often the racer furthest behind is out. */
  knockoutEveryMs: number;
}

export const DEFAULT_TIMINGS: RaceTimings = {
  countdownMs: RACE_LIMITS.countdownMs,
  submissionGraceMs: RACE_LIMITS.submissionGraceMs,
  lobbyReconnectMs: RACE_LIMITS.lobbyReconnectMs,
  closedRetentionMs: 5 * 60_000,
  idleLobbyMs: 30 * 60_000,
  standingsIntervalMs: RACE_LIMITS.standingsIntervalMs,
  lateJoinCutoffMs: RACE_LIMITS.lateJoinCutoffMs,
  quickJoinWindowMs: RACE_LIMITS.quickJoinWindowMs,
  inactiveMs: RACE_LIMITS.inactiveMs,
  botFillMs: RACE_LIMITS.botFillMs,
  botGapMs: [700, 3_200],
  knockoutEveryMs: 15_000,
};

/** The speed bots are built around for a player with no results yet (and guests). */
const DEFAULT_BOT_WPM = 40;

type CreateInput = z.output<typeof createRoomSchema>;

/**
 * The authoritative race server: it decides when countdowns and races start and end,
 * picks the text, issues each player's test, ranks the server-scored results and stores
 * them. Clients only ask (join, ready, start) and type.
 */
/** A listed room's players, as faces (seated order). */
function faces(room: RaceRoom): RaceFace[] {
  return room
    .humans()
    .slice(0, ROOM_FACES_MAX)
    .map((player) => ({ name: player.displayName, avatarUrl: player.avatarUrl }));
}

export class RaceService {
  readonly registry = new RoomRegistry();
  /** Set while the server winds down before a restart: the latest it waits (server clock). */
  drainingUntil: number | null = null;

  constructor(
    private readonly broadcast: RaceBroadcaster,
    private readonly timings: RaceTimings = DEFAULT_TIMINGS,
    private readonly now: () => number = Date.now,
  ) {}

  // --- Queries -------------------------------------------------------------------------------

  /**
   * Rooms waiting for players, then races under way (with the leader's progress; closed to
   * joiners, so without a code). Link-only rooms are listed too, as in a lobby where you can
   * see them, but without their code or host: only the invitation link opens them.
   */
  publicRooms(): PublicRoomSummary[] {
    const now = this.now();
    // A race every person has left still runs for its watchers, but isn't offered to others.
    const peopled = this.registry.racingRooms().filter((room) => room.humans().length > 0);
    const racing = peopled.map((room) => {
      const open = room.visibility === "PUBLIC";
      const host = open ? room.players.get(room.hostId) : undefined;
      const lead = Math.max(0, ...room.liveStandings().map((standing) => standing.progress));
      return {
        // Closed to joiners, open to watchers (public races only: a link-only room's code
        // stays with its link).
        code: open ? room.code : null,
        visibility: open ? ("PUBLIC" as const) : ("PRIVATE" as const),
        host: host?.displayName ?? "",
        hostAvatarUrl: host?.avatarUrl ?? null,
        players: room.humans().length,
        maxPlayers: room.maxPlayers,
        state: room.state,
        settings: room.settings,
        startsInMs: null,
        progress: Math.min(1, lead),
        quickJoin: room.quickJoin,
        faces: open ? faces(room) : [],
      };
    });
    const waiting = this.registry.waitingRooms(now).map((room) => {
      const open = room.visibility === "PUBLIC";
      const host = open ? room.players.get(room.hostId) : undefined;
      return {
        code: open ? room.code : null,
        visibility: open ? ("PUBLIC" as const) : ("PRIVATE" as const),
        host: host?.displayName ?? "",
        hostAvatarUrl: host?.avatarUrl ?? null,
        players: room.humans().length,
        maxPlayers: room.maxPlayers,
        state: room.state,
        settings: room.settings,
        startsInMs:
          room.state === "COUNTDOWN" && room.startsAt !== null
            ? Math.max(0, room.startsAt - now)
            : null,
        progress: null,
        quickJoin: room.quickJoin,
        faces: open ? faces(room) : [],
      };
    });
    return [...waiting, ...racing];
  }

  /** Who is online, racing and waiting right now (the lobby header). */
  liveStats(): RaceLiveStats {
    const now = this.now();
    const face = (player: Player) => ({ name: player.displayName, avatarUrl: player.avatarUrl });
    const faces: RaceLiveStats["faces"] = [];
    const races: RaceLiveStats["races"] = [];
    const waitingByLanguage: Record<string, number> = {};
    let racing = 0;
    let waiting = 0;
    for (const room of this.registry.all()) {
      // People only: bots and ghosts never count as players online or racing.
      const players = room.humans();
      const listed = room.visibility === "PUBLIC";
      if (room.state === "COUNTDOWN" || room.state === "IN_PROGRESS") {
        if (players.length === 0) continue; // only bots left
        racing += players.length;
        races.push({
          language: room.settings.language,
          visibility: room.visibility,
          players: players.length,
          elapsedMs:
            room.state === "IN_PROGRESS" && room.startsAt !== null
              ? Math.max(0, now - room.startsAt)
              : null,
          faces: listed ? players.map(face) : [],
        });
      } else if (listed && isLobbyState(room.state)) {
        waiting += players.length;
        waitingByLanguage[room.settings.language] =
          (waitingByLanguage[room.settings.language] ?? 0) + players.length;
      } else {
        continue;
      }
      if (listed) faces.push(...players.map(face));
    }
    return {
      online: this.broadcast.online(),
      racing: { races: races.length, players: racing },
      waiting,
      faces: faces.slice(0, 12),
      races,
      waitingByLanguage,
    };
  }

  /**
   * Everyone with the multiplayer pages open and what they're doing: racing (countdown or
   * race), waiting in a room, or in the lobby. Racers first; capped at PRESENCE_LIST_MAX.
   */
  async onlinePlayers(): Promise<OnlinePlayers> {
    const ids = this.broadcast.onlineUsers();
    const rank: Record<PresenceStatus, number> = { racing: 0, waiting: 1, lobby: 2 };
    const statusOf = (userId: string) => {
      const room = this.registry.roomOf(userId);
      if (!room || isFinalState(room.state) || !room.has(userId)) {
        return { status: "lobby" as const, language: null };
      }
      return {
        status:
          room.state === "COUNTDOWN" || room.state === "IN_PROGRESS"
            ? ("racing" as const)
            : ("waiting" as const),
        language: room.settings.language,
      };
    };
    const ordered = ids
      .map((userId) => ({ userId, ...statusOf(userId) }))
      .sort((a, b) => rank[a.status] - rank[b.status])
      .slice(0, PRESENCE_LIST_MAX);
    const people = new Map(
      (await raceRepository.findPeople(ordered.map((entry) => entry.userId))).map((person) => [
        person.id,
        person,
      ]),
    );
    const players = ordered.flatMap((entry) => {
      const person = people.get(entry.userId);
      if (!person) return [];
      return [
        {
          username: person.username,
          displayName: person.profile?.displayName ?? person.username,
          avatarUrl: person.profile?.avatarUrl ?? null,
          guest: person.isGuest,
          status: entry.status,
          language: entry.language,
        },
      ];
    });
    return { total: ids.length, players };
  }

  /** Every room still open or running, for staff monitoring (usernames only). */
  monitorRooms(now = this.now()): LiveRoom[] {
    return this.registry
      .all()
      .filter((room) => !isFinalState(room.state))
      .map((room) => ({
        code: room.code,
        competitionId: room.competitionId,
        state: room.state,
        visibility: room.visibility,
        language: room.settings.language,
        host: room.players.get(room.hostId)?.username ?? "",
        players: room.active().map((player) => ({
          username: player.username,
          connected: player.disconnectedAt === null,
        })),
        maxPlayers: room.maxPlayers,
        idleSeconds: Math.max(0, Math.round((now - room.touchedAt) / 1000)),
      }));
  }

  /** Staff cancel a live room (players see the reason). False when no such open room. */
  async cancelByStaff(code: string): Promise<{ competitionId: string } | null> {
    const room = this.registry.get(code);
    if (!room || isFinalState(room.state)) return null;
    await this.cancel(room, "Cancelled by a moderator");
    return { competitionId: room.competitionId };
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

  /** A room someone may watch: any open one but a ghost race (one player's own). */
  watchable(code: string): RoomState {
    const room = this.registry.get(code);
    if (!room || room.practice)
      throw new SocketError("NOT_FOUND", "No race to watch with that code");
    return room.snapshot(this.now());
  }

  /** A room a friend may be invited to, or sent to: a people's room still taking players. */
  private invitable(room: RaceRoom | undefined): boolean {
    return (
      !!room &&
      !room.practice &&
      room.visibility !== "MATCH" &&
      isLobbyState(room.state) &&
      !room.isFull()
    );
  }

  /** Sends an online friend an invitation to the player's room. */
  async invite(userId: string, username: string): Promise<null> {
    const room = this.seatedRoom(userId);
    const me = room.players.get(userId);
    if (!me || me.left) throw new SocketError("NOT_FOUND", "You are not in this room");
    const full = room.isFull();
    if (!this.invitable(room)) {
      throw new SocketError(
        full ? "ROOM_FULL" : "INVALID_STATE",
        full ? "Your room is full" : "Invites are for rooms still taking players",
      );
    }
    const friend = (await raceRepository.friends(userId)).find(
      (candidate) => candidate.username === username,
    );
    if (!friend) throw new SocketError("FORBIDDEN", "You can invite your friends only");
    if (this.broadcast.socketsOf(friend.id).length === 0) {
      throw new SocketError("NOT_FOUND", `${friend.displayName} isn't online right now`);
    }
    this.broadcast.invited(friend.id, {
      code: room.code,
      from: { username: me.username, displayName: me.displayName },
      language: room.settings.language,
      at: this.now(),
    });
    return null;
  }

  /** The player's friends who are online, and the room each could be joined in. */
  async onlineFriends(userId: string): Promise<OnlineFriend[]> {
    const friends = await raceRepository.friends(userId);
    return friends
      .filter((friend) => this.broadcast.socketsOf(friend.id).length > 0)
      .map((friend) => {
        const room = this.registry.roomOf(friend.id);
        return {
          username: friend.username,
          displayName: friend.displayName,
          avatarUrl: friend.avatarUrl,
          room: room && this.invitable(room) ? room.code : null,
        };
      });
  }

  /** A reaction from a player to their room (the socket layer rate-limits it). */
  emote(userId: string, emote: RaceEmote): null {
    const room = this.seatedRoom(userId);
    const player = room.players.get(userId);
    if (!player || player.left) throw new SocketError("NOT_FOUND", "You are not in this room");
    this.broadcast.emote({ code: room.code, username: player.username, emote, at: this.now() });
    return null;
  }

  /** Refuses anything that would start a new race while the server winds down. */
  assertOpen(): void {
    if (this.drainingUntil !== null) throw new SocketError("UNAVAILABLE", DRAIN_MESSAGE);
  }

  async create(userId: string, input: CreateInput, startMode?: RoomStartMode): Promise<RoomState> {
    this.assertOpen();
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
    room.lateJoinCutoffMs = this.timings.lateJoinCutoffMs;
    room.startMode = startMode ?? input.startMode;
    this.registry.add(room);
    this.seat(room, userId);
    this.prepareText(room);
    return this.publish(room);
  }

  /**
   * Picks the race text while the room waits, so everyone can read it before the start (and
   * the countdown needn't). A settings change invalidates it and picks again; a pick that
   * arrives after that, or after the countdown began, is dropped.
   */
  private prepareText(room: RaceRoom): void {
    const version = ++room.textVersion;
    room.pendingText = null;
    this.chooseText(room).then(
      (text) => {
        if (room.textVersion !== version || !isLobbyState(room.state)) return;
        room.pendingText = text;
        this.publish(room);
      },
      (error: unknown) => {
        logger.warn("Could not prepare the race text", { code: room.code, error: String(error) });
      },
    );
  }

  /** Whether the user and anyone in the room have blocked one another. */
  private async blockedIn(room: RaceRoom, userId: string): Promise<boolean> {
    const people = [...room.players.values()].filter((player) => player.virtual === null);
    const pairs = await blockedPairKeys([userId, ...people.map((player) => player.userId)]);
    return [...pairs].some((pair) => pair.includes(userId));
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
    // Rejoining a room you're in (above) still works; taking a new seat doesn't.
    this.assertOpen();
    if (await this.blockedIn(room, userId)) {
      throw new SocketError("FORBIDDEN", "You can't join this room");
    }
    await this.leaveCurrent(userId, code);
    room.addPlayer(await this.profile(userId), this.now());
    this.seat(room, userId);
    if (room.state === "COUNTDOWN") {
      // Joined during the countdown: same text, same start as everyone else.
      const state = this.publish(room);
      await this.issueMissing(room);
      return state;
    }
    room.syncReadiness(this.now());
    this.maybeAutoStart(room);
    return this.publish(room);
  }

  async quick(userId: string, language: LanguageCode): Promise<RoomState> {
    this.assertOpen();
    const current = this.registry.roomOf(userId);
    if (current?.visibility === "PUBLIC" && isLobbyState(current.state)) {
      return current.snapshot(this.now());
    }
    const open = this.registry.findOpenPublic(language, this.now());
    // Never put someone in a public room with a person either of them has blocked.
    if (open && !(await this.blockedIn(open, userId))) return this.join(userId, open.code);
    const state = await this.create(userId, {
      visibility: "PUBLIC",
      maxPlayers: RACE_LIMITS.publicRoomSize,
      settings: { ...PUBLIC_SETTINGS, language },
      startMode: "auto",
    });
    const room = this.registry.get(state.code);
    if (!room) return state;
    room.quickJoin = true;
    this.armBotFill(room);
    return this.publish(room);
  }

  /**
   * Nobody else in a Quick Join room after a few seconds: bots come in, around the player's
   * own speed. How many (2 to 5, see `BOT_RANGE`) and when are random: the first after a few seconds, which
   * starts the usual countdown, then the others one at a time while it runs, like people
   * dropping in. No more come once another person has joined.
   */
  private armBotFill(room: RaceRoom): void {
    const firstMs = Math.round(this.timings.botFillMs * (0.6 + Math.random() * 0.8));
    this.schedule(room, "bots", firstMs, async () => {
      if (!isLobbyState(room.state) || room.virtuals().length > 0) return;
      const people = room.humans();
      const [only] = people;
      if (people.length !== 1 || !only) return;
      const around =
        (await raceRepository.recentAverageWpm(only.userId, room.settings.language)) ??
        DEFAULT_BOT_WPM;
      // The await let other events run: someone may have joined, or the room moved on.
      if (!isLobbyState(room.state) || room.humans().length !== 1) return;
      const random = virtualRandom(randomInt(0, MAX_SEED + 1));
      const [least, most] = BOT_RANGE;
      const count = Math.min(
        this.timings.botCountOverride ?? randomInt(least, most + 1),
        room.maxPlayers - 1,
      );
      const speeds = botSpeeds(around, count, random);
      const taken = new Set<string>();
      const [gapMin, gapMax] = this.timings.botGapMs;
      const join = (index: number) => {
        const wpm = speeds[index];
        if (wpm === undefined) return;
        // Too late (or the room moved on), or a person came in: the field is set.
        if (index > 0 && (!this.botCanJoin(room) || room.humans().length > 1)) return;
        const now = this.now();
        const bot = botProfile(index, wpm, random, taken);
        taken.add(bot.profile.username);
        const seated = room.addVirtual(bot.profile, bot.racer, now);
        // Joining during the countdown: the others' paces are already set, so it needs its
        // own now (without one it would stand at the start and never finish).
        this.paceOne(room, seated);
        room.syncReadiness(now);
        if (index === 0) this.maybeAutoStart(room);
        this.publish(room);
        if (index + 1 < speeds.length) {
          this.schedule(room, "bots", randomInt(gapMin, gapMax + 1), () => {
            join(index + 1);
          });
        }
      };
      join(0);
    });
  }

  /**
   * A bot can still take a seat: the room is open to joiners (the lobby, or a countdown not
   * yet in its last moments, like for people) with time to spare, and not full.
   */
  private botCanJoin(room: RaceRoom): boolean {
    const now = this.now();
    if (room.isFull() || !room.isOpen(now)) return false;
    const startsAt = room.startsAt;
    return startsAt === null || startsAt - now > this.timings.lateJoinCutoffMs * 2;
  }

  /**
   * Race your ghost: the player's best race in the language, and the week's fastest (when
   * that's someone else), replayed beside them. Bots make up the field when there aren't
   * two ghosts. With `username`, that player's best run takes the week's fastest's place, and
   * no bots join. A room of its own, closed to everyone else; the countdown starts at once.
   */
  async ghost(userId: string, language: LanguageCode, username?: string): Promise<RoomState> {
    this.assertOpen();
    const rival = username === undefined ? null : await this.rivalRun(userId, language, username);
    const since = new Date(this.now() - GHOST_WEEK_MS);
    const [own, top, average] = await Promise.all([
      raceRepository.bestRun({ userId, language }),
      rival ? null : raceRepository.bestRun({ language, since, excludeUserId: userId }),
      raceRepository.recentAverageWpm(userId, language),
    ]);
    const state = await this.create(
      userId,
      {
        visibility: "PRIVATE",
        maxPlayers: RACE_LIMITS.maxPlayers,
        settings: { ...DEFAULT_SETTINGS, language },
        startMode: "auto",
      },
      "auto",
    );
    const room = this.registry.get(state.code);
    if (!room) return state;
    room.practice = true;
    if (rival) room.ghostOf = username ?? null;
    const now = this.now();
    const ghosts = [
      rival &&
        ghostProfile(
          "rival",
          rival.displayName,
          `Ghost of ${rival.displayName} · ${String(Math.round(rival.wpm))} wpm`,
          rival,
          rival.character,
        ),
      own &&
        ghostProfile(
          "you",
          "Your best",
          `Ghost · ${String(Math.round(own.wpm))} wpm`,
          own,
          own.character,
        ),
      top &&
        ghostProfile(
          "top",
          top.displayName,
          `Week's fastest · ${String(Math.round(top.wpm))} wpm`,
          top,
          top.character,
        ),
    ].filter((ghost) => ghost !== null);
    for (const ghost of ghosts) room.addVirtual(ghost.profile, ghost.racer, now);
    const random = virtualRandom(randomInt(0, MAX_SEED + 1));
    const missing = rival ? 0 : Math.max(0, 2 - ghosts.length);
    const taken = new Set<string>();
    botSpeeds(average ?? own?.wpm ?? DEFAULT_BOT_WPM, missing, random).forEach((wpm, index) => {
      const bot = botProfile(index, wpm, random, taken);
      taken.add(bot.profile.username);
      room.addVirtual(bot.profile, bot.racer, now);
    });
    await this.startCountdown(room, this.timings.countdownMs);
    return room.snapshot(this.now());
  }

  /**
   * The run of a chosen player, by the same rules as their profile: someone hidden, or who
   * blocked the player, simply isn't found. Null for the player's own name (the usual race).
   */
  private async rivalRun(userId: string, language: LanguageCode, username: string) {
    const rival = await findVisibleUser(username, { userId }).catch((error: unknown) => {
      if (error instanceof HttpError) return null;
      throw error;
    });
    if (!rival || (rival.isGuest && rival.id !== userId))
      throw new SocketError("NOT_FOUND", `No player called ${username} was found`);
    if (rival.id === userId) return null;
    const attemptId = await ghostAttemptOf(rival.id, language);
    const run = attemptId ? await raceRepository.bestRun({ language, attemptId }) : null;
    if (!run)
      throw new SocketError(
        "NOT_FOUND",
        `${rival.profile.displayName} has no ${LANGUAGES[language].name} race or test to replay yet`,
      );
    return run;
  }

  /**
   * Race again: the room reopens once with the same settings, size and visibility (a public
   * one is listed, so others can join too), and everyone from the race sees its code
   * (`nextCode`) and can follow. Open to a racer as soon as their own result is in, even
   * while others are still typing. A matched race can't be repeated.
   */
  async rematch(userId: string): Promise<RoomState> {
    this.assertOpen();
    const room = this.registry.roomOf(userId);
    const through =
      room?.state === "IN_PROGRESS" && (room.players.get(userId)?.result ?? null) !== null;
    if (!room || !(isFinalState(room.state) || through)) {
      throw new SocketError("INVALID_STATE", "The race isn't over yet");
    }
    if (room.visibility === "MATCH") {
      throw new SocketError("FORBIDDEN", "Matched races can't be repeated. Search again");
    }
    // Against ghosts again: a fresh run (your best may have just changed).
    if (room.practice) return this.ghost(userId, room.settings.language, room.ghostOf ?? undefined);
    const next = room.nextCode ? this.registry.get(room.nextCode) : undefined;
    if (next?.isOpen(this.now()) && !next.isFull()) return this.join(userId, next.code);
    const settings = { ...room.settings };
    const state = await this.create(userId, {
      visibility: room.visibility,
      maxPlayers: room.maxPlayers,
      settings,
      startMode: room.startMode,
    });
    room.nextCode = state.code;
    const nextRoom = this.registry.get(state.code);
    if (nextRoom && room.quickJoin) {
      nextRoom.quickJoin = true;
      this.armBotFill(nextRoom);
      this.publish(nextRoom);
    }
    this.publish(room);
    return nextRoom ? nextRoom.snapshot(this.now()) : state;
  }

  /** Whether the user is seated in a room that hasn't ended (they can't queue or be matched). */
  /**
   * A room's players as a party for ranked search: asked by the host, in a room of people
   * (not ranked, not a ghost race) that hasn't started, 2 to matchSize - 1 of them, all
   * with accounts (ranked races are rated).
   */
  partyOf(hostId: string): {
    code: string;
    language: LanguageCode;
    members: { userId: string; displayName: string }[];
  } {
    const room = this.registry.roomOf(hostId);
    if (room?.hostId !== hostId) {
      throw new SocketError("FORBIDDEN", "Only the room's host can start a party search");
    }
    if (room.visibility === "MATCH" || room.practice || !isLobbyState(room.state)) {
      throw new SocketError("INVALID_STATE", "Search together from a room that hasn't started");
    }
    if (room.virtuals().length > 0) {
      throw new SocketError(
        "INVALID_STATE",
        "Ranked races are for this room's players only: start a new room first",
      );
    }
    const members = room.humans().filter((player) => !player.left);
    if (members.length < 2 || members.length >= RACE_LIMITS.matchSize) {
      throw new SocketError(
        "INVALID_STATE",
        `A party is 2 to ${String(RACE_LIMITS.matchSize - 1)} players`,
      );
    }
    if (members.some((player) => player.guest)) {
      throw new SocketError("FORBIDDEN", "Everyone needs a free account to play ranked races");
    }
    return {
      code: room.code,
      language: room.settings.language,
      members: members.map((player) => ({
        userId: player.userId,
        displayName: player.displayName,
      })),
    };
  }

  /** Whether the player is still waiting in room `code` (a party searching from it). */
  waitingIn(userId: string, code: string): boolean {
    const room = this.registry.roomOf(userId);
    return room?.code === code && isLobbyState(room.state);
  }

  /**
   * How a matched race ended, for the tournament: still running, or over with its winner
   * (null when nobody won: cancelled, or no verified result). Gone rooms count as over.
   */
  matchOutcome(code: string): { done: false } | { done: true; winner: string | null } {
    const room = this.registry.get(code);
    if (!room) return { done: true, winner: null };
    if (room.state === "FINISHED") {
      return {
        done: true,
        winner: room.standings?.find((entry) => entry.place === 1)?.key ?? null,
      };
    }
    if (room.state === "CANCELLED") return { done: true, winner: null };
    return { done: false };
  }

  /** In a race that has started (not just a lobby): can't be pulled into another. */
  isRacing(userId: string): boolean {
    const room = this.registry.roomOf(userId);
    return room?.state === "COUNTDOWN" || room?.state === "IN_PROGRESS";
  }

  /** Signed in on any tab right now (this instance). */
  isOnline(userId: string): boolean {
    return this.broadcast.socketsOf(userId).length > 0;
  }

  /** Tells a player their tournament race is ready. */
  sendTournamentMatch(userId: string, event: TournamentMatchEvent): void {
    this.broadcast.tournamentMatch(userId, event);
  }

  isBusy(userId: string): boolean {
    const room = this.registry.roomOf(userId);
    return room !== undefined && !isFinalState(room.state);
  }

  /**
   * A race arranged by matchmaking: everyone is seated and ready, and the countdown starts
   * at once. The room is closed to anyone else.
   */
  async createMatch(
    userIds: string[],
    language: LanguageCode,
    options: {
      wordCount?: number;
      tournament?: { id: string; slug: string; name: string; round: number };
    } = {},
  ): Promise<RoomState> {
    this.assertOpen();
    const profiles = await Promise.all(userIds.map((userId) => this.profile(userId)));
    for (const userId of userIds) {
      if (this.isBusy(userId)) throw new SocketError("INVALID_STATE", "A player is already racing");
    }
    for (const userId of userIds) await this.leaveCurrent(userId); // finished rooms only
    const [host, ...others] = profiles;
    if (!host || others.length === 0) throw new SocketError("INVALID_STATE", "Too few players");
    const code = this.registry.newCode();
    const settings = {
      ...DEFAULT_SETTINGS,
      language,
      ...(options.wordCount !== undefined && { wordCount: options.wordCount }),
    };
    // Matched races are ranked: they count towards the current season's ratings.
    // Tournament matches aren't (a bracket is its own contest).
    const season = options.tournament ? null : await findActiveSeason(new Date(this.now()));
    const competitionId = await raceRepository.createCompetition({
      code,
      hostId: host.userId,
      visibility: "MATCH",
      settings: { ...settings, maxPlayers: profiles.length },
      seasonId: season?.id ?? null,
      tournament: options.tournament
        ? { id: options.tournament.id, round: options.tournament.round }
        : null,
    });
    const now = this.now();
    const room = new RaceRoom(code, competitionId, "MATCH", profiles.length, settings, host, now);
    for (const profile of others) room.addPlayer(profile, now, true);
    if (options.tournament) {
      const { slug, name, round } = options.tournament;
      room.tournament = { slug, name, round };
    }
    for (const player of room.active()) player.ready = true;
    room.syncReadiness(now);
    this.registry.add(room);
    for (const profile of profiles) this.seat(room, profile.userId);
    await this.startCountdown(room);
    return room.snapshot(this.now());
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
    if (racing && room.players.get(userId)?.result) {
      // Already through: they move on (another race, the lobby) and keep their place.
      room.release(userId, now);
      this.registry.unseat(userId, room.code);
      this.broadcast.leave(userId, room.code);
      this.publish(room);
      return null;
    }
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
    // A public race under way runs on with its bots, for whoever is watching. Otherwise bots
    // and ghosts don't race on their own.
    const runsOn =
      room.visibility === "PUBLIC" &&
      !room.practice &&
      room.state === "IN_PROGRESS" &&
      room.virtuals().length > 0;
    if (room.humans().length === 0 && !runsOn) {
      await this.cancel(room, "Everyone left");
      return;
    }
    if (
      room.visibility === "MATCH" &&
      room.state === "COUNTDOWN" &&
      remaining < RACE_LIMITS.minPlayers
    ) {
      // A matched race has no lobby to go back to.
      await this.cancel(room, "Your opponent left before the start");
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
    for (const player of room.humans()) player.ready = false;
    room.syncReadiness(this.now());
    await raceRepository.updateSettings(room.competitionId, { ...room.settings, maxPlayers });
    if (Object.keys(changes).length > 0) this.prepareText(room);
    return this.publish(room);
  }

  /**
   * Rooms that start on their own ("auto", e.g. Quick Join) begin the countdown as soon as a
   * second player is in; more players can still join during it (they get the same text and
   * start together). Rooms whose host starts them begin by themselves only once full.
   * Matched races start when they are created.
   */
  private maybeAutoStart(room: RaceRoom): void {
    if (room.visibility === "MATCH" || !room.canStart()) return;
    if (room.startMode === "host" && !room.isFull()) return;
    const window =
      room.startMode === "auto"
        ? Math.max(this.timings.countdownMs, this.timings.quickJoinWindowMs)
        : this.timings.countdownMs;
    this.startCountdown(room, window).catch((error: unknown) => {
      this.fail(room, error);
    });
  }

  /** The host starts a room that waits for them, once two players are in. */
  async hostStart(userId: string): Promise<RoomState> {
    const room = this.seatedRoom(userId);
    if (room.hostId !== userId) throw new SocketError("FORBIDDEN", "Only the host can start");
    if (room.visibility === "MATCH") {
      throw new SocketError("INVALID_STATE", "Matched races start on their own");
    }
    if (!isLobbyState(room.state)) throw new SocketError("INVALID_STATE", "The race has started");
    this.assertOpen();
    if (!room.canStart()) {
      throw new SocketError("INVALID_STATE", "Wait for a second player to join");
    }
    await this.startCountdown(room, this.timings.countdownMs);
    return room.snapshot(this.now());
  }

  // --- The race --------------------------------------------------------------------------------

  /** Picks the text on the server: common words, or a random passage from the library. */
  private async chooseText(room: RaceRoom): Promise<Omit<RaceText, "expiresAt">> {
    const seed = randomInt(0, MAX_SEED + 1);
    const { settings } = room;
    let text: string;
    let passageId: string | null = null;
    let source: RaceText["source"] = null;
    const passage =
      settings.text === "passage"
        ? await raceRepository.randomPassage(settings.language, (count) =>
            Math.floor(createSeededRandom(seed)() * count),
          )
        : null;
    if (passage) {
      text = passage.content;
      passageId = passage.id;
      source = passage.title ? { title: passage.title, attribution: passage.attribution } : null;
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
      // A wrong word must be fixed before the next: nobody races to the end on wrong words.
      correctWords: true,
    });
    return {
      seed,
      setup,
      passageId,
      source,
      engine: buildTest(setup, seed).engine,
      length: graphemes(setup.customText.trim()).length,
    };
  }

  private async startCountdown(
    room: RaceRoom,
    countdownMs = this.timings.countdownMs,
  ): Promise<void> {
    const now = this.now();
    room.moveTo("COUNTDOWN", now);
    room.countdownStartedAt = now;
    room.startsAt = now + countdownMs;
    room.endsAt =
      room.startsAt + (this.timings.raceMsOverride ?? room.settings.timeLimitSeconds * 1000);
    this.publish(room);

    // The text everyone has been reading in the lobby, or a fresh one (matched races).
    const text = room.pendingText ?? (await this.chooseText(room));
    // The await above let other events run: this countdown may have fallen through.
    if (!this.isCountdown(room, now)) return;
    room.text = {
      ...text,
      expiresAt: new Date(now + countdownMs + this.timings.submissionGraceMs).toISOString(),
    };
    this.pace(room);
    // Schedule the start first: issuing tests (also to players who join meanwhile) must
    // never delay the moment everyone starts.
    this.schedule(room, "start", room.startsAt - this.now(), () => this.beginRace(room));
    await this.issueMissing(room);
  }

  /**
   * Issues the race's test to every seated player who has none yet: everyone at the start
   * of the countdown, and anyone who joins during it. Each gets their own attempt for the
   * same text, all expiring together.
   */
  private async issueMissing(room: RaceRoom): Promise<void> {
    const text = room.text;
    const countdownAt = room.countdownStartedAt;
    if (!text || countdownAt === null) return;
    for (;;) {
      if (!this.isCountdown(room, countdownAt)) return;
      // People only: bots and ghosts run on their timelines, with no test of their own.
      const players = room
        .humans()
        .filter((player) => player.attemptId === null && !room.issuing.has(player.userId));
      if (players.length === 0) return;
      for (const player of players) room.issuing.add(player.userId);
      let issued: Awaited<ReturnType<typeof issueAttempt>>[];
      try {
        issued = await Promise.all(
          players.map((player) =>
            issueAttempt(
              player.userId,
              text.setup,
              text.seed,
              { context: "COMPETITION", ...(text.passageId && { passageId: text.passageId }) },
              new Date(countdownAt),
              this.timings.countdownMs + this.timings.submissionGraceMs,
            ),
          ),
        );
      } finally {
        for (const player of players) room.issuing.delete(player.userId);
      }
      // If this countdown fell through (back to the lobby, perhaps already counting down
      // again) it is no longer this call's to finish; and anyone who left meanwhile doesn't
      // race. Their issued tests simply expire unused. A test that arrives just after the
      // start still counts: that player starts a moment late.
      const sameRace =
        room.countdownStartedAt === countdownAt &&
        (room.state === "COUNTDOWN" || room.state === "IN_PROGRESS");
      if (!sameRace) return;
      const racing = players
        .map((player, index) => ({ player, attempt: issued[index] }))
        .filter(({ player }) => !player.left && room.players.get(player.userId) === player);
      for (const { player, attempt } of racing) {
        if (!attempt) continue;
        player.attemptId = attempt.attemptId;
        player.live = new LiveTracker(text.engine, text.length, room.startsAt ?? this.now());
        this.registry.trackAttempt(attempt.attemptId, room.code);
        this.sendAssignment(room, player);
      }
      await raceRepository.addParticipants(
        room.competitionId,
        racing.map(({ player }) => player.userId),
        room.hostId,
      );
    }
  }

  /**
   * Whether the room is still in the countdown that started at `startedAt`. Checked after
   * every await in `startCountdown`: other events (departures, a new countdown) may have run.
   */
  private isCountdown(room: RaceRoom, startedAt: number): boolean {
    return room.state === "COUNTDOWN" && room.countdownStartedAt === startedAt;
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
    this.startStandings(room);
    this.watchInactivity(room);
    this.finishVirtuals(room);
  }

  /** Each bot and ghost gets its timeline for the race text (a new one per race). */
  private pace(room: RaceRoom): void {
    const text = room.text;
    if (!text || room.startsAt === null || room.endsAt === null) return;
    const random = virtualRandom(text.seed);
    for (const player of room.virtuals()) this.paceOne(room, player, random);
  }

  /**
   * One virtual racer's timeline for the race text, once the text is known (from the
   * countdown on). Before that it does nothing: the countdown paces everyone.
   */
  private paceOne(
    room: RaceRoom,
    player: Player,
    random = virtualRandom(randomInt(0, MAX_SEED + 1)),
  ): void {
    const text = room.text;
    const racer = player.virtual;
    if (!text || !racer || room.startsAt === null || room.endsAt === null) return;
    if (room.state !== "COUNTDOWN" && room.state !== "IN_PROGRESS") return;
    const times = racer.points
      ? ghostTimeline(racer.points, text.length)
      : botTimeline(text.length, racer.wpm, racer.accuracy, random);
    player.pace = new PaceTracker(times, room.startsAt, room.endsAt, racer.accuracy, this.now);
  }

  /** A virtual racer's result is in when it finishes the text (or when the time runs out). */
  private finishVirtuals(room: RaceRoom): void {
    for (const player of room.virtuals()) {
      const pace = player.pace;
      if (!pace) continue;
      const at = pace.finishAt ?? room.endsAt ?? this.now();
      this.schedule(room, `virtual:${player.userId}`, at - this.now(), async () => {
        if (room.state !== "IN_PROGRESS" || player.result) return;
        player.result = pace.result;
        if (room.allSubmitted()) await this.finish(room);
        else this.publish(room);
      });
    }
  }

  /**
   * Racers who type nothing for `inactiveMs` (from the start, or since their last keystroke)
   * are taken out: their seat is freed, their result isn't saved, and they are told why.
   * Checked a few times a second's worth of slack; a race with only idle racers ends early.
   */
  private watchInactivity(room: RaceRoom): void {
    // A function, so the state is read afresh: removing racers can end the race.
    const racing = () => room.state === "IN_PROGRESS";
    const check = async () => {
      if (!racing()) return;
      const now = this.now();
      const idle = room
        .humans()
        .filter(
          (player) =>
            player.result === null &&
            player.knockedOutAt === null &&
            !(player.live?.stats().finished ?? false) &&
            now - (player.lastInputAt ?? room.startsAt ?? now) >= this.timings.inactiveMs,
        );
      for (const player of idle) await this.removeInactive(room, player.userId);
      if (racing()) {
        this.schedule(room, "inactivity", Math.min(1000, this.timings.inactiveMs / 2), check);
      }
    };
    this.schedule(room, "inactivity", Math.min(5000, this.timings.inactiveMs / 2), check);
  }

  private async removeInactive(room: RaceRoom, userId: string): Promise<void> {
    if (!room.has(userId)) return;
    const now = this.now();
    room.removePlayer(userId, now);
    this.registry.unseat(userId, room.code);
    this.broadcast.leave(userId, room.code);
    this.broadcast.removed(userId, room.code, "inactive");
    await raceRepository.markLeft(room.competitionId, userId, new Date(now));
    await this.afterDeparture(room);
  }

  /**
   * Live standings go to the room on a fixed beat (2 Hz), and only when something changed.
   * Keystrokes are never relayed to opponents: N players cost N small batches in and at
   * most two broadcasts out per second, however fast anyone types.
   */
  private startStandings(room: RaceRoom): void {
    let last = "";
    const timer = setInterval(() => {
      if (room.state !== "IN_PROGRESS") return;
      if (room.settings.mode === "knockout") this.knockOut(room);
      room.sampleTraces(this.now());
      const players = room.liveStandings();
      const signature = JSON.stringify(players);
      if (signature === last) return;
      last = signature;
      this.broadcast.standings({ code: room.code, serverTime: this.now(), players });
    }, this.timings.standingsIntervalMs);
    timer.unref();
    room.timers.set("standings", timer);
  }

  /**
   * Knockout: every `knockoutEveryMs` the racer furthest behind is out, until one is left
   * (those already through the text are safe). Their run stops counting; the room is told.
   */
  private knockOut(room: RaceRoom): void {
    const now = this.now();
    const since = room.lastKnockoutAt ?? room.startsAt ?? now;
    if (now - since < this.timings.knockoutEveryMs) return;
    const standings = new Map(room.liveStandings().map((entry) => [entry.username, entry]));
    const still = [...room.players.values()].filter((player) => {
      const live = standings.get(player.username);
      return (
        !player.left &&
        player.attemptId !== null &&
        player.knockedOutAt === null &&
        player.result === null &&
        live !== undefined &&
        !live.finished &&
        !live.rejected
      );
    });
    room.lastKnockoutAt = now;
    if (still.length < 2) return;
    const last = still.reduce((worst, player) => {
      const a = standings.get(player.username);
      const b = standings.get(worst.username);
      if (!a || !b) return worst;
      return a.progress < b.progress || (a.progress === b.progress && a.wpm < b.wpm)
        ? player
        : worst;
    });
    last.knockedOutAt = now;
    this.publish(room);
    if (room.allSubmitted()) void this.finish(room);
  }

  /**
   * A batch of the player's keystrokes. It is validated and replayed by the player's
   * LiveTracker; anything impossible or malformed rejects their live progress (and later
   * their result's verification).
   */
  progress(userId: string, from: number, events: EngineEvent[]): ProgressAck {
    const room = this.registry.roomOf(userId);
    const player = room?.players.get(userId);
    if (!room || !player?.live || player.left) {
      throw new SocketError("INVALID_STATE", "You are not racing");
    }
    // After the end nothing changes any more: acknowledge without applying.
    if (room.state !== "COUNTDOWN" && room.state !== "IN_PROGRESS") {
      return { received: player.live.count };
    }
    const before = player.live.count;
    const outcome = player.live.accept(from, events, this.now());
    if (!outcome.ok) {
      logger.warn("Race progress rejected", { code: room.code, reason: outcome.reason });
      throw new SocketError("INVALID_PROGRESS", outcome.reason);
    }
    if (outcome.received > before) player.lastInputAt = this.now();
    // Sudden death: the first mistake puts the racer out at once, like a knockout. Their
    // run counts up to the mistake, and the race no longer waits for them.
    if (
      room.settings.mode === "sudden-death" &&
      room.state === "IN_PROGRESS" &&
      player.live.cleanChars !== null &&
      player.knockedOutAt === null &&
      player.result === null
    ) {
      player.knockedOutAt = this.now();
      this.publish(room);
      if (room.allSubmitted()) void this.finish(room);
    }
    return { received: outcome.received };
  }

  /** Whether an attempt is a player's run in a ranked (matched) race. */
  isRankedAttempt(attemptId: string): boolean {
    return this.registry.roomOfAttempt(attemptId)?.visibility === "MATCH";
  }

  /** Extra integrity flags for a race submission (see LiveTracker). */
  checkSubmission(check: SubmissionCheck): string[] {
    const room = this.registry.roomOfAttempt(check.attemptId);
    const player = room?.players.get(check.userId);
    if (!room || player?.attemptId !== check.attemptId || !player.live) return [];
    const flags: string[] = [];
    if (player.live.rejection) flags.push("RACE_PROGRESS_REJECTED");
    else if (!player.live.continuedBy(check.events)) flags.push("RACE_STREAM_MISMATCH");
    return flags;
  }

  /** A server-scored result from the regular submission endpoint. */
  async recordResult(result: CompetitionResult): Promise<void> {
    const room = this.registry.roomOfAttempt(result.attemptId);
    const player = room?.players.get(result.userId);
    if (!room || player?.attemptId !== result.attemptId) return;
    if (room.state !== "IN_PROGRESS") return; // too late (or never started): stays a plain test
    if (player.result) return; // one result per player
    player.result = {
      wpm: result.wpm,
      accuracy: result.accuracy,
      correctChars: result.correctChars,
      // Reaching the end on wrong words isn't finishing: such a run ranks by what it got
      // right, below everyone who finished.
      completed:
        result.completed &&
        (room.text ? finishedFairly(result.correctChars, room.text.length) : true),
      verified: result.verified,
      durationMs: result.durationMs,
    };
    if (room.allSubmitted()) await this.finish(room);
    else this.publish(room);
  }

  private async finish(room: RaceRoom): Promise<void> {
    if (room.state !== "IN_PROGRESS") return;
    const now = this.now();
    room.sampleTraces(Math.min(now, room.endsAt ?? now));
    room.clearTimers();
    room.moveTo("FINISHED", now);
    // Everyone who was given the race's test (left or not); not those who left before it.
    const raced = [...room.players.values()].filter(
      (player) => player.attemptId !== null || player.virtual !== null,
    );
    const entry = (player: Player) => ({
      key: player.userId,
      result: player.result,
      left: player.left,
      cleanChars: player.live?.cleanChars ?? null,
      outAt: player.knockedOutAt,
    });
    const mode = room.settings.mode;
    room.standings = rankRace(raced.map(entry), mode);
    if (room.humans().length === 0) {
      // Everyone left and the bots raced on: watchers get the ranking, but there is no
      // person's result to store.
      await raceRepository.cancel(room.competitionId, new Date(now));
      this.publish(room);
      return;
    }
    // The record holds people only, placed among themselves: bots and ghosts aren't stored.
    const people = rankRace(raced.filter((player) => player.virtual === null).map(entry), mode);
    let stored: boolean;
    try {
      stored = await raceRepository.finish(
        room.competitionId,
        new Date(now),
        people.map((standing) => ({
          ...standing,
          userId: standing.key,
          attemptId: room.players.get(standing.key)?.attemptId ?? null,
        })),
      );
    } catch (error) {
      // Players have seen the ranking, but it couldn't be stored: close the record (as
      // cancelled) rather than leave it open, and keep the failure visible in the log.
      logger.error("Could not store race results", {
        code: room.code,
        error: error instanceof Error ? (error.stack ?? error.message) : String(error),
      });
      await raceRepository.cancel(room.competitionId, new Date(now)).catch(() => undefined);
      this.publish(room);
      return;
    }
    if (!stored) {
      logger.warn("Race already closed; results not stored again", { code: room.code });
      this.publish(room);
      return;
    }
    this.publish(room);
    await this.afterRace(room, now);
  }

  /**
   * Once per stored race: ratings (ranked races only) and achievements. Failures are logged,
   * never surfaced: the race result itself is already safe.
   */
  private async afterRace(room: RaceRoom, now: number): Promise<void> {
    try {
      const changes = await rateCompetition(room.competitionId, new Date(now));
      for (const change of changes ?? []) {
        room.ratings.set(change.key, { after: change.after, delta: change.delta });
      }
    } catch (error) {
      logger.error("Could not rate a race", { code: room.code, error: String(error) });
    }
    room.unlocked = await awardForRace(room.competitionId, new Date(now));
    try {
      const raced = [...room.players.values()].filter(
        (player) => player.attemptId !== null && player.virtual === null,
      );
      const ids = raced.map((player) => player.userId);
      const [counts, bests, streaks] = await Promise.all([
        raceRepository.finishedRaceCounts(ids),
        raceRepository.previousBests(
          raced.map((player) => ({ userId: player.userId, attemptId: player.attemptId })),
          room.settings.language,
        ),
        raceRepository.winStreaks(ids),
      ]);
      room.raceCounts = counts;
      for (const id of ids) {
        room.history.set(id, {
          previousBest: bests.get(id) ?? null,
          winStreak: streaks.get(id) ?? 0,
        });
      }
    } catch (error) {
      logger.error("Could not count races", { code: room.code, error: String(error) });
    }
    // One update with the ratings, race counts and achievements for the results screen.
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
      const nobodyHere = room.humans().every((player) => player.sockets.size === 0);
      if (
        isLobbyState(room.state) &&
        (nobodyHere || now - room.touchedAt >= this.timings.idleLobbyMs)
      ) {
        if (nobodyHere && now - room.touchedAt < this.timings.lobbyReconnectMs) continue;
        await this.cancel(room, "The room was idle");
      }
    }
  }

  /**
   * Before a restart (a deploy): no new races or seats, rooms that haven't started are
   * cancelled with the reason, and everyone connected is told. Races under way run to their
   * end (results still arrive over HTTP); resolves once none are left, or after `maxMs`.
   */
  async drain(maxMs: number): Promise<void> {
    const until = this.now() + maxMs;
    this.drainingUntil = until;
    this.broadcast.draining(until);
    for (const room of this.registry.all()) {
      if (isLobbyState(room.state) || room.state === "COUNTDOWN") {
        await this.cancel(room, "The server is updating. Try again in a minute or two.");
      }
    }
    // Races only bots are left in aren't worth waiting for.
    const running = () =>
      this.registry.all().some((room) => room.state === "IN_PROGRESS" && room.humans().length > 0);
    while (running() && this.now() < until) {
      await new Promise((resolve) => setTimeout(resolve, 250));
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

/** How far back "the week's fastest" ghost is chosen from. */
const GHOST_WEEK_MS = 7 * 24 * 60 * 60_000;

const DEFAULT_SETTINGS: RaceSettings = {
  language: "en",
  text: "words",
  wordCount: 30,
  timeLimitSeconds: 120,
  mode: "standard",
};

/** Quick Join rooms: a longer run of common words, like a one-minute test for most typists. */
const PUBLIC_SETTINGS: RaceSettings = {
  ...DEFAULT_SETTINGS,
  wordCount: 75,
  timeLimitSeconds: 180,
};
