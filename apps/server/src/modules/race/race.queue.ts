import { RACE_LIMITS, type LanguageCode } from "@typinglab/shared";

/**
 * The quick-match queue's rules, without I/O. Players are matched with others of similar
 * skill (recent average net wpm); the accepted difference widens the longer they wait, so
 * nobody waits forever for a perfect opponent. Players without enough history have no
 * skill estimate and can be matched with anyone.
 */

export interface QueueEntry {
  userId: string;
  language: LanguageCode;
  skill: number | null;
  queuedAt: number;
}

/** Accepted skill difference at the start of a search, in wpm. */
const BASE_RANGE_WPM = 10;
/** The range grows by this much per second waited. */
const RANGE_GROWTH_WPM_PER_SECOND = 1.5;
/** After this long, anyone in the language will do. */
const OPEN_AFTER_MS = 30_000;

/** The skill difference an entry accepts after waiting `waitedMs`; null = anyone. */
export function rangeFor(entry: QueueEntry, now: number): number | null {
  const waited = Math.max(0, now - entry.queuedAt);
  if (entry.skill === null || waited >= OPEN_AFTER_MS) return null;
  return BASE_RANGE_WPM + (RANGE_GROWTH_WPM_PER_SECOND * waited) / 1000;
}

/** Two players match when each accepts the other's skill. */
export function compatible(a: QueueEntry, b: QueueEntry, now: number): boolean {
  if (a.language !== b.language || a.userId === b.userId) return false;
  if (a.skill === null || b.skill === null) return true;
  const difference = Math.abs(a.skill - b.skill);
  const ranges = [rangeFor(a, now), rangeFor(b, now)];
  return ranges.every((range) => range === null || difference <= range);
}

/**
 * Groups of players to start races with, taken longest-waiting first. A group is the
 * waiting player plus the closest compatible others, up to `matchSize`. Each player is
 * in at most one group, so one pass can never create two matches for the same person.
 * Players who have blocked each other are never grouped.
 */
export function formGroups(
  entries: readonly QueueEntry[],
  now: number,
  matchSize: number = RACE_LIMITS.matchSize,
  /** Pairs that must never share a race (one has blocked the other). */
  apart: (a: string, b: string) => boolean = () => false,
): QueueEntry[][] {
  const fits = (a: QueueEntry, b: QueueEntry) =>
    compatible(a, b, now) && !apart(a.userId, b.userId);
  const waiting = [...entries].sort((a, b) => a.queuedAt - b.queuedAt);
  const taken = new Set<string>();
  const groups: QueueEntry[][] = [];
  for (const entry of waiting) {
    if (taken.has(entry.userId)) continue;
    const closest = waiting
      .filter((other) => !taken.has(other.userId) && fits(entry, other))
      .sort(
        (a, b) =>
          Math.abs((a.skill ?? entry.skill ?? 0) - (entry.skill ?? 0)) -
            Math.abs((b.skill ?? entry.skill ?? 0) - (entry.skill ?? 0)) || a.queuedAt - b.queuedAt,
      )
      .slice(0, matchSize - 1);
    // Everyone in the group must accept everyone else, not just the first player.
    const group = [entry];
    for (const candidate of closest) {
      if (group.every((member) => fits(member, candidate))) group.push(candidate);
    }
    if (group.length < RACE_LIMITS.minPlayers) continue;
    for (const member of group) taken.add(member.userId);
    groups.push(group);
  }
  return groups;
}
