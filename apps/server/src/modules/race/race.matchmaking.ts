import { RACE_LIMITS, type LanguageCode, type QueueStatus } from "@typinglab/shared";

import { SocketError } from "../../sockets/events.js";
import { logger } from "../../utils/logger.js";
import { getPlatformSettings } from "../platform/platform.service.js";
import { blockedPairKeys } from "../social/social.service.js";
import { raceRepository } from "./race.repository.js";
import { formGroups, rangeFor, type QueueEntry } from "./race.queue.js";
import type { RaceService } from "./race.service.js";

/** Side effects towards the searching players; implemented by the socket layer. */
export interface QueueBroadcaster {
  status(userId: string, status: QueueStatus): void;
  matched(userId: string, code: string): void;
  ended(userId: string, reason: "timeout" | "cancelled"): void;
}

export interface MatchmakingOptions {
  tickMs?: number;
  timeoutMs?: number;
}

/**
 * Quick match. The queue lives in memory (one instance, see docs/MULTIPLAYER.md §6) and is
 * matched on a one-second beat. Guarantees:
 * - one entry per user: joining again while searching changes nothing;
 * - nobody in an unfinished race can queue, and joining any room leaves the queue;
 * - matched players leave the queue before the race is created, and matching never runs
 *   twice at once, so no player can be placed in two matches;
 * - if creating the race fails, the players go back to the queue with their wait intact;
 * - a cancelled search, a disconnect (last socket closed) and a timeout all end the search.
 * Every resolved search is recorded (MATCHED, CANCELLED or TIMED_OUT) for wait-time metrics.
 */
export class MatchmakingService {
  private readonly entries = new Map<string, QueueEntry>();
  /** Players whose matched race is being created right now. */
  private readonly placing = new Set<string>();
  private matching = false;
  /** Searching parties: room code to the members' names (shown to each of them). */
  private readonly parties = new Map<string, string[]>();
  private readonly timer: NodeJS.Timeout;
  private readonly timeoutMs: number;

  constructor(
    private readonly race: RaceService,
    private readonly broadcast: QueueBroadcaster,
    options: MatchmakingOptions = {},
    private readonly now: () => number = Date.now,
  ) {
    this.timeoutMs = options.timeoutMs ?? RACE_LIMITS.queueTimeoutMs;
    this.timer = setInterval(() => {
      void this.tick();
    }, options.tickMs ?? 1000);
    this.timer.unref();
  }

  isQueued(userId: string): boolean {
    return this.entries.has(userId) || this.placing.has(userId);
  }

  async join(userId: string, language: LanguageCode): Promise<QueueStatus> {
    const existing = this.entries.get(userId);
    if (existing) return this.statusOf(existing);
    if (!(await getPlatformSettings()).matchmakingEnabled) {
      throw new SocketError("FORBIDDEN", "Matchmaking is paused at the moment");
    }
    if (this.placing.has(userId) || this.race.isBusy(userId)) {
      throw new SocketError("INVALID_STATE", "Leave your current race before searching");
    }
    // Ranked races count towards ratings: they need an account.
    if ((await raceRepository.findProfile(userId))?.guest !== false) {
      throw new SocketError("FORBIDDEN", "Create a free account to play ranked races");
    }
    const skill = await raceRepository.recentSkill(userId);
    // The user may have joined (or been matched) while the skill was loading.
    const again = this.entries.get(userId);
    if (again) return this.statusOf(again);
    if (this.placing.has(userId) || this.race.isBusy(userId)) {
      throw new SocketError("INVALID_STATE", "Leave your current race before searching");
    }
    const entry: QueueEntry = { userId, language, skill, queuedAt: this.now() };
    this.entries.set(userId, entry);
    void this.tick();
    return this.statusOf(entry);
  }

  /**
   * The host's room searches for a ranked race together: everyone in it is queued as one
   * party, waits in the room meanwhile, and is placed in the same race.
   */
  async joinParty(hostId: string): Promise<QueueStatus> {
    if (!(await getPlatformSettings()).matchmakingEnabled) {
      throw new SocketError("FORBIDDEN", "Matchmaking is paused at the moment");
    }
    const party = this.race.partyOf(hostId);
    if (this.parties.has(party.code)) {
      const mine = this.entries.get(hostId);
      if (mine) return this.statusOf(mine);
    }
    for (const member of party.members) {
      if (this.isQueued(member.userId)) {
        throw new SocketError("INVALID_STATE", `${member.displayName} is already searching`);
      }
    }
    const skills = await Promise.all(
      party.members.map((member) => raceRepository.recentSkill(member.userId)),
    );
    const queuedAt = this.now();
    // Checked again after the await: a member may have left or started searching.
    const again = this.race.partyOf(hostId);
    if (
      again.code !== party.code ||
      again.members.length !== party.members.length ||
      party.members.some((member) => this.isQueued(member.userId))
    ) {
      throw new SocketError("INVALID_STATE", "The room changed: try again");
    }
    this.parties.set(
      party.code,
      party.members.map((member) => member.displayName),
    );
    party.members.forEach((member, index) => {
      this.entries.set(member.userId, {
        userId: member.userId,
        language: party.language,
        skill: skills[index] ?? null,
        queuedAt,
        party: party.code,
      });
    });
    for (const member of party.members) {
      const entry = this.entries.get(member.userId);
      if (entry) this.broadcast.status(member.userId, this.statusOf(entry));
    }
    void this.tick();
    const mine = this.entries.get(hostId);
    if (!mine) throw new SocketError("INVALID_STATE", "The search ended");
    return this.statusOf(mine);
  }

  /**
   * Stops a search (cancel, disconnect or joining a room). No-op when not searching. A
   * party searches together: one member stopping stops it for all (and tells them).
   */
  async leave(userId: string, notify = false): Promise<void> {
    const entry = this.entries.get(userId);
    if (!entry) return;
    this.entries.delete(userId);
    await this.record(entry, "CANCELLED");
    if (notify) this.broadcast.ended(userId, "cancelled");
    if (entry.party) await this.endParty(entry.party, "cancelled");
  }

  /** Ends a party's search for everyone still in it. */
  private async endParty(code: string, reason: "timeout" | "cancelled"): Promise<void> {
    this.parties.delete(code);
    for (const member of [...this.entries.values()]) {
      if (member.party !== code) continue;
      this.entries.delete(member.userId);
      await this.record(member, reason === "timeout" ? "TIMED_OUT" : "CANCELLED");
      this.broadcast.ended(member.userId, reason);
    }
  }

  /** One matching pass: time out stale searches, then form and start matches. */
  async tick(): Promise<void> {
    if (this.matching) return; // never two passes at once
    this.matching = true;
    try {
      const now = this.now();
      for (const entry of [...this.entries.values()]) {
        if (!this.searching(entry)) continue; // cancelled during an earlier await
        if (now - entry.queuedAt >= this.timeoutMs) {
          this.entries.delete(entry.userId);
          // Stored before the player is told, so what they see is already on record.
          await this.record(entry, "TIMED_OUT");
          this.broadcast.ended(entry.userId, "timeout");
          if (entry.party) await this.endParty(entry.party, "timeout");
        }
      }
      // Someone who joined a room meanwhile is no longer searching. A party waits in its
      // own room; a member who left it (or a room that started) ends the party's search.
      for (const entry of [...this.entries.values()]) {
        if (!this.searching(entry)) continue;
        const stillThere = entry.party
          ? this.race.waitingIn(entry.userId, entry.party)
          : !this.race.isBusy(entry.userId);
        if (stillThere) continue;
        this.entries.delete(entry.userId);
        await this.record(entry, "CANCELLED");
        if (entry.party) {
          this.broadcast.ended(entry.userId, "cancelled");
          await this.endParty(entry.party, "cancelled");
        }
      }
      const blocked = await blockedPairKeys([...this.entries.keys()]);
      const apart = (a: string, b: string) => blocked.has(a < b ? `${a}:${b}` : `${b}:${a}`);
      // Read the queue after the await: a search cancelled meanwhile is gone from it.
      const groups = formGroups([...this.entries.values()], now, RACE_LIMITS.matchSize, apart);
      for (const group of groups) {
        // Creating an earlier group's race awaits too; anyone who cancelled meanwhile drops
        // the group, and its other players stay queued for the next pass.
        if (!group.every((member) => this.searching(member))) continue;
        // Out of the queue before the race exists: no second match can pick them.
        for (const member of group) {
          this.entries.delete(member.userId);
          this.placing.add(member.userId);
        }
        try {
          await this.start(group);
        } finally {
          for (const member of group) this.placing.delete(member.userId);
        }
      }
      for (const entry of this.entries.values()) {
        this.broadcast.status(entry.userId, this.statusOf(entry));
      }
    } catch (error) {
      logger.error("Matchmaking pass failed", { error: String(error) });
    } finally {
      this.matching = false;
    }
  }

  private async start(group: QueueEntry[]): Promise<void> {
    const [first] = group;
    if (!first) return;
    try {
      // Parties wait in their room: out of it now, into the race.
      for (const member of group) {
        if (member.party) {
          this.parties.delete(member.party);
          await this.race.leave(member.userId);
        }
      }
      const room = await this.race.createMatch(
        group.map((member) => member.userId),
        first.language,
      );
      for (const member of group) {
        this.broadcast.matched(member.userId, room.code);
        await this.record(member, "MATCHED", room.competitionId);
      }
    } catch (error) {
      logger.warn("Could not start a matched race; players stay queued", {
        error: error instanceof Error ? error.message : String(error),
      });
      // Back in the queue with their original wait, unless they're now busy elsewhere.
      for (const member of group) {
        if (!this.race.isBusy(member.userId)) this.entries.set(member.userId, member);
      }
    }
  }

  /** Whether this search is still queued (not cancelled, timed out or matched since). */
  private searching(entry: QueueEntry): boolean {
    return this.entries.get(entry.userId) === entry;
  }

  private statusOf(entry: QueueEntry): QueueStatus {
    const range = rangeFor(entry, this.now());
    return {
      language: entry.language,
      queuedAt: entry.queuedAt,
      skill: entry.skill === null ? null : Math.round(entry.skill),
      party: entry.party ? (this.parties.get(entry.party) ?? []) : [],
      rangeWpm: range === null ? null : Math.round(range),
      searching: [...this.entries.values()].filter((other) => other.language === entry.language)
        .length,
    };
  }

  private async record(
    entry: QueueEntry,
    outcome: "MATCHED" | "CANCELLED" | "TIMED_OUT",
    competitionId?: string,
  ): Promise<void> {
    await raceRepository
      .recordMatchmaking({
        userId: entry.userId,
        languageCode: entry.language,
        skill: entry.skill,
        outcome,
        queuedAt: new Date(entry.queuedAt),
        resolvedAt: new Date(this.now()),
        ...(competitionId && { competitionId }),
      })
      .catch((error: unknown) => {
        logger.warn("Could not record a matchmaking search", { error: String(error) });
      });
  }

  /** Server shutdown: end every search. */
  async shutdown(): Promise<void> {
    clearInterval(this.timer);
    for (const userId of [...this.entries.keys()]) await this.leave(userId, true);
  }
}
