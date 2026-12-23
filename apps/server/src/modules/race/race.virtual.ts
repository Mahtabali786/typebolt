import { createSeededRandom, RACE_CHARACTERS, type RaceCharacter } from "@typinglab/shared";

import type { LiveStats } from "./race.live.js";
import type { PlayerProfile, PlayerResult } from "./race.room.js";

/**
 * Virtual racers: bots that fill a quiet Quick Join, and ghosts that replay a past race.
 * Both run on a timeline worked out before the start (the moment each character is typed),
 * so the server moves them along with the clock and nothing has to be simulated per tick.
 * They are always labelled, never stored with the race and never rated.
 */

export type VirtualKind = "bot" | "ghost";

export interface VirtualRacer {
  kind: VirtualKind;
  /** Shown on hover, e.g. "64 wpm" or "Your best · 72 wpm". */
  label: string;
  /** Typing speed the timeline is built for. */
  wpm: number;
  accuracy: number;
  /** A ghost's run: [ms since its start, characters typed by then], in order. */
  points: readonly (readonly [number, number])[] | null;
}

/** Synthetic ids: they never reach the database (where user ids are UUIDs). */
const VIRTUAL_PREFIX = "virtual:";

export function isVirtualId(userId: string): boolean {
  return userId.startsWith(VIRTUAL_PREFIX);
}

const BOT_NAMES = [
  "Comet",
  "Pixel",
  "Turbo",
  "Nova",
  "Echo",
  "Blitz",
  "Rusty",
  "Zippy",
  "Quill",
  "Sprocket",
  "Dash",
  "Bolt",
  "Kiwi",
  "Mochi",
  "Atlas",
  "Juno",
];

/** Characters the virtual racers wear (not "avatar": they have no picture). */
const VIRTUAL_CHARACTERS = RACE_CHARACTERS.filter(
  (character): character is Exclude<RaceCharacter, "avatar"> => character !== "avatar",
);

/** Speeds bots race at, around the player's own: one a bit slower, one close, one faster. */
export function botSpeeds(around: number, count: number, random: () => number): number[] {
  const spread = [0.82, 0.97, 1.12, 0.9, 1.05];
  return Array.from({ length: count }, (_, index) => {
    const factor = (spread[index % spread.length] ?? 1) * (0.95 + random() * 0.1);
    return Math.round(Math.min(180, Math.max(15, around * factor)));
  });
}

export function botProfile(
  index: number,
  wpm: number,
  random: () => number,
  taken: ReadonlySet<string>,
): { profile: PlayerProfile; racer: VirtualRacer } {
  const free = BOT_NAMES.filter((name) => !taken.has(`bot_${name.toLowerCase()}`));
  const name = free[Math.floor(random() * free.length)] ?? `Bot${String(index + 1)}`;
  const character = VIRTUAL_CHARACTERS[Math.floor(random() * VIRTUAL_CHARACTERS.length)] ?? "robot";
  // Slower bots make a few more mistakes, as people do.
  const accuracy = Math.round((wpm > 90 ? 97.5 : wpm > 55 ? 96 : 94) + random() * 2);
  return {
    profile: {
      userId: `${VIRTUAL_PREFIX}bot:${String(index)}:${name}`,
      username: `bot_${name.toLowerCase()}`,
      displayName: name,
      avatarUrl: null,
      character,
      skin: "classic",
      effect: "none",
      guest: false,
    },
    racer: { kind: "bot", label: `${String(wpm)} wpm`, wpm, accuracy, points: null },
  };
}

export function ghostProfile(
  key: string,
  displayName: string,
  label: string,
  source: { wpm: number; accuracy: number; points: readonly (readonly [number, number])[] },
  character: RaceCharacter,
): { profile: PlayerProfile; racer: VirtualRacer } {
  return {
    profile: {
      userId: `${VIRTUAL_PREFIX}ghost:${key}`,
      username: `ghost_${key}`,
      displayName,
      avatarUrl: null,
      character: character === "avatar" ? "runner" : character,
      skin: "classic",
      effect: "none",
      guest: false,
    },
    racer: {
      kind: "ghost",
      label,
      wpm: source.wpm,
      accuracy: source.accuracy,
      points: source.points,
    },
  };
}

/**
 * When a bot types each character (ms after the start): a short reaction before the first
 * key, then a steady rhythm that drifts from word to word, with the odd pause where a person
 * would notice a typo and fix it. Scaled so the whole text takes what `wpm` implies.
 */
export function botTimeline(
  length: number,
  wpm: number,
  accuracy: number,
  random: () => number,
): number[] {
  const reaction = 250 + random() * 450;
  const raw: number[] = [];
  let at = 0;
  let pace = 1;
  for (let index = 0; index < length; index++) {
    if (index % 5 === 0) pace = Math.min(1.35, Math.max(0.7, pace * (0.85 + random() * 0.3)));
    let gap = pace * (0.75 + random() * 0.5);
    // A typo noticed and fixed: a pause worth a few keystrokes.
    if (random() * 100 > accuracy) gap += 2 + random() * 3;
    at += gap;
    raw.push(at);
  }
  const total = (length / 5 / Math.max(1, wpm)) * 60_000;
  const scale = at > 0 ? total / at : 0;
  return raw.map((value) => Math.round(reaction + value * scale));
}

/**
 * A ghost's timeline from its run ([ms, characters typed by then]): each character at the
 * moment the run reached it, read between the samples. Past the end of the run (a longer
 * text than it typed) it carries on at its average speed.
 */
export function ghostTimeline(
  run: readonly (readonly [number, number])[],
  length: number,
): number[] {
  const points: (readonly [number, number])[] = [[0, 0], ...run];
  const last = points.at(-1) ?? [0, 0];
  const perChar = last[1] > 0 ? last[0] / last[1] : 60_000 / (40 * 5);
  const times: number[] = [];
  let segment = 1;
  for (let index = 1; index <= length; index++) {
    while (segment < points.length && (points[segment]?.[1] ?? 0) < index) segment++;
    const after = points[segment];
    const before = points[segment - 1];
    if (!after || !before) {
      times.push(Math.round(last[0] + (index - last[1]) * perChar));
      continue;
    }
    const span = after[1] - before[1];
    const share = span > 0 ? (index - before[1]) / span : 1;
    times.push(Math.round(before[0] + share * (after[0] - before[0])));
  }
  return times;
}

/**
 * A virtual racer in a race: where it is at any moment (on the server's clock), and its
 * result, known from the start. Reads like the LiveTracker of a real player.
 */
export class PaceTracker {
  readonly result: PlayerResult;
  /** Server time it finishes the text, or null when the time runs out first. */
  readonly finishAt: number | null;

  constructor(
    private readonly times: readonly number[],
    private readonly startsAt: number,
    private readonly endsAt: number,
    private readonly accuracy: number,
    private readonly clock: () => number,
  ) {
    const length = times.length;
    const end = times.at(-1) ?? 0;
    const completed = length > 0 && startsAt + end <= endsAt;
    this.finishAt = completed ? startsAt + end : null;
    const durationMs = completed ? end : endsAt - startsAt;
    const typed = completed ? length : this.charsAt(endsAt);
    this.result = {
      wpm: durationMs > 0 ? Math.round((typed / 5 / (durationMs / 60_000)) * 10) / 10 : 0,
      accuracy,
      correctChars: typed,
      completed,
      verified: true,
      durationMs,
    };
  }

  /** Characters typed by server time `at`. */
  charsAt(at: number): number {
    const elapsed = Math.min(at, this.endsAt) - this.startsAt;
    if (elapsed <= 0) return 0;
    let low = 0;
    let high = this.times.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if ((this.times[middle] ?? Infinity) <= elapsed) low = middle + 1;
      else high = middle;
    }
    return low;
  }

  get count(): number {
    return this.typedChars();
  }

  typedChars(): number {
    return this.charsAt(this.clock());
  }

  /** A virtual racer types every character right. */
  correctChars(): number {
    return this.typedChars();
  }

  stats(): LiveStats {
    const now = this.clock();
    const chars = this.charsAt(now);
    const length = this.times.length;
    const finished = this.finishAt !== null && now >= this.finishAt;
    const elapsed = Math.min(now, this.finishAt ?? this.endsAt) - this.startsAt;
    return {
      progress: length > 0 ? Math.min(1, chars / length) : 0,
      // A virtual racer types every character right.
      typed: length > 0 ? Math.min(1, chars / length) : 0,
      wpm: chars > 0 && elapsed > 0 ? Math.round(chars / 5 / (elapsed / 60_000)) : 0,
      accuracy: chars > 0 ? this.accuracy : 100,
      finished,
      finishedAt: finished ? this.finishAt : null,
      rejected: false,
    };
  }
}

export function virtualRandom(seed: number): () => number {
  return createSeededRandom(seed);
}

/**
 * How many bots join a quiet Quick Join room: a random number in this range, picked afresh for
 * every room (so sometimes 2, sometimes 4, sometimes 5), however many people are online.
 */
export const BOT_RANGE = [2, 5] as const;
