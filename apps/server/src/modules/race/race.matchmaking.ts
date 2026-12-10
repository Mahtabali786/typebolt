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

  /** Stops a search (cancel, disconnect or joining a room). No-op when not searching. */
  async leave(userId: string, notify = false): Promise<void> {
    const entry = this.entries.get(userId);
    if (!entry) return;
    this.entries.delete(userId);
    await this.record(entry, "CANCELLED");
    if (notify) this.broadcast.ended(userId, "cancelled");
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
        }
      }
      // Someone who joined a room meanwhile is no longer searching.
      for (const entry of [...this.entries.values()]) {
        if (this.searching(entry) && this.race.isBusy(entry.userId)) {
          this.entries.delete(entry.userId);
          await this.record(entry, "CANCELLED");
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
