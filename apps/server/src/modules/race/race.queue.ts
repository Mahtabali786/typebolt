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
  /** Friends searching together (their room's code): always placed in the same race. */
  party?: string | null;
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

/** Searching players as units: a party, or one player alone. */
function unitsOf(entries: readonly QueueEntry[]): QueueEntry[][] {
  const parties = new Map<string, QueueEntry[]>();
  const units: QueueEntry[][] = [];
  for (const entry of entries) {
    if (!entry.party) {
      units.push([entry]);
      continue;
    }
    const party = parties.get(entry.party);
    if (party) party.push(entry);
    else {
      const members = [entry];
      parties.set(entry.party, members);
      units.push(members);
    }
  }
  return units;
}

/**
 * Groups of players to start races with, taken longest-waiting first. A group is the
 * waiting player (or party) plus the closest compatible others, up to `matchSize`. Each
 * player is in at most one group, so one pass can never create two matches for the same
 * person. Players who have blocked each other are never grouped. A party is placed whole
 * and always with at least one player from outside it: friends don't rate off each other.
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
  const unitFits = (a: readonly QueueEntry[], b: readonly QueueEntry[]) =>
    a.every((x) => b.every((y) => fits(x, y)));
  const skillOf = (unit: readonly QueueEntry[]) => {
    const known = unit.flatMap((member) => (member.skill === null ? [] : [member.skill]));
    return known.length === 0 ? null : known.reduce((sum, value) => sum + value, 0) / known.length;
  };
  const waitedSince = (unit: readonly QueueEntry[]) =>
    Math.min(...unit.map((member) => member.queuedAt));
  const units = unitsOf(entries)
    .filter((unit) => unit.length < matchSize)
    .sort((a, b) => waitedSince(a) - waitedSince(b));
  const taken = new Set<readonly QueueEntry[]>();
  const groups: QueueEntry[][] = [];
  for (const unit of units) {
    if (taken.has(unit)) continue;
    const skill = skillOf(unit);
    const distance = (other: readonly QueueEntry[]) =>
      Math.abs((skillOf(other) ?? skill ?? 0) - (skill ?? 0));
    const closest = units
      .filter((other) => other !== unit && !taken.has(other) && unitFits(unit, other))
      .sort((a, b) => distance(a) - distance(b) || waitedSince(a) - waitedSince(b));
    // Everyone in the group must accept everyone else, not just the first player.
    const group: QueueEntry[][] = [unit];
    let size = unit.length;
    for (const candidate of closest) {
      if (size + candidate.length > matchSize) continue;
      if (group.every((member) => unitFits(member, candidate))) {
        group.push(candidate);
        size += candidate.length;
      }
    }
    if (group.length < 2 || size < RACE_LIMITS.minPlayers) continue;
    for (const member of group) taken.add(member);
    groups.push(group.flat());
  }
  return groups;
}
