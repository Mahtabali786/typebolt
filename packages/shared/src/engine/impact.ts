import type { KeyStat } from "./types.js";

/**
 * What each key cost in words per minute, from the time and characters the engine found lost
 * on it (docs/TYPING_ENGINE.md §7.1). An estimate: it asks how fast the same typing would
 * have been without the mistakes and with the slow presses at the typist's own usual pace.
 */

export interface KeyImpact {
  /** Lower case: "A" and "a" are one key to practise. */
  key: string;
  /** Wrong presses where this key was due. */
  wrong: number;
  /** Right presses that took unusually long. */
  slow: number;
  wrongWpm: number;
  slowWpm: number;
  /** wrongWpm + slowWpm: the two never share a moment of the test. */
  totalWpm: number;
}

export interface WpmImpact {
  /** Measured. */
  currentWpm: number;
  /** Estimated: what the keys below cost together. */
  recoverableWpm: number;
  /** currentWpm + recoverableWpm. */
  potentialWpm: number;
  /** Costliest first; only keys that cost something worth showing. */
  keys: KeyImpact[];
}

/** Keys that cost less than this are left out: nobody can act on them. */
export const MIN_KEY_IMPACT_WPM = 0.05;
const CHARS_PER_WORD = 5;
const MINUTE_MS = 60_000;

/**
 * Null when the results were saved before these costs were measured. `stats` may be the sum
 * of several tests, with their total time and average speed.
 */
export function wpmImpact(
  stats: Readonly<Record<string, KeyStat>>,
  { wpm, durationMs }: { wpm: number; durationMs: number },
): WpmImpact | null {
  const measured = Object.entries(stats).filter(([, stat]) => stat.slow !== undefined);
  if (measured.length === 0 || durationMs <= 0) return null;

  const keys = new Map<string, Record<"wrong" | "slow" | "wrongMs" | "slowMs" | "chars", number>>();
  let lostMs = 0;
  for (const [char, stat] of measured) {
    const key = char.toLowerCase();
    const sum = keys.get(key) ?? { wrong: 0, slow: 0, wrongMs: 0, slowMs: 0, chars: 0 };
    sum.wrong += stat.wrong ?? 0;
    sum.slow += stat.slow ?? 0;
    sum.wrongMs += stat.wrongMs ?? 0;
    sum.slowMs += stat.slowMs ?? 0;
    sum.chars += stat.lostChars ?? 0;
    lostMs += (stat.wrongMs ?? 0) + (stat.slowMs ?? 0);
    keys.set(key, sum);
  }

  /*
   * With C characters in time D, and c characters and t milliseconds lost, the speed without
   * the losses is (C + c) / (D - t). Its gain over C / D is (c + t * C/D) / (D - t): a plain
   * sum over the keys, so their shares add up to the whole with nothing counted twice.
   */
  const charsPerMs = (wpm * CHARS_PER_WORD) / MINUTE_MS;
  const left = durationMs - lostMs;
  if (left <= 0) return null;
  const cost = (chars: number, ms: number) =>
    (((chars + ms * charsPerMs) / left) * MINUTE_MS) / CHARS_PER_WORD;

  const impacts = [...keys]
    .map(([key, sum]) => {
      const wrongWpm = cost(sum.chars, sum.wrongMs);
      const slowWpm = cost(0, sum.slowMs);
      return {
        key,
        wrong: sum.wrong,
        slow: sum.slow,
        wrongWpm,
        slowWpm,
        totalWpm: wrongWpm + slowWpm,
      };
    })
    .filter((impact) => impact.totalWpm >= MIN_KEY_IMPACT_WPM)
    .sort((a, b) => b.totalWpm - a.totalWpm || a.key.localeCompare(b.key));
  const recoverableWpm = impacts.reduce((sum, impact) => sum + impact.totalWpm, 0);
  return { currentWpm: wpm, recoverableWpm, potentialWpm: wpm + recoverableWpm, keys: impacts };
}
