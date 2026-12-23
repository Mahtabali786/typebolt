import type { KeyStat, WpmImpact } from "@typinglab/shared";

export interface WeakKey {
  key: string;
  errorRate: number;
  averageLatencyMs: number;
  presses: number;
}

/**
 * Keys that cost the most in one test: highest error rate first, then slowest. Keys typed
 * fewer than `minPresses` times are ignored (one slip is not a pattern), and so is space.
 */
export function weakestKeys(stats: Record<string, KeyStat>, limit = 3, minPresses = 3): WeakKey[] {
  return Object.entries(stats)
    .filter(([key, stat]) => key.trim() !== "" && stat.presses >= minPresses)
    .map(([key, stat]) => ({
      key,
      presses: stat.presses,
      errorRate: stat.errors / stat.presses,
      averageLatencyMs: stat.totalLatencyMs / stat.presses,
    }))
    .sort((a, b) => b.errorRate - a.errorRate || b.averageLatencyMs - a.averageLatencyMs)
    .slice(0, limit);
}

export interface KeyDetail extends WeakKey {
  errors: number;
}

/**
 * The keys to work on after a test, in two lists: the most mistyped (only keys with errors)
 * and the slowest (time before the key, against the test's average). Space and keys typed
 * fewer than `minPresses` times are left out.
 */
export function keyBreakdown(
  stats: Record<string, KeyStat>,
  limit = 4,
  minPresses = 2,
): { errors: KeyDetail[]; slowest: KeyDetail[]; averageLatencyMs: number } {
  const keys = Object.entries(stats)
    .filter(([key, stat]) => key.trim() !== "" && stat.presses >= minPresses)
    .map(([key, stat]) => ({
      key,
      presses: stat.presses,
      errors: stat.errors,
      errorRate: stat.errors / stat.presses,
      averageLatencyMs: stat.totalLatencyMs / stat.presses,
    }));
  const presses = keys.reduce((sum, key) => sum + key.presses, 0);
  const averageLatencyMs =
    presses > 0
      ? keys.reduce((sum, key) => sum + key.averageLatencyMs * key.presses, 0) / presses
      : 0;
  return {
    errors: keys
      .filter((key) => key.errors > 0)
      .sort((a, b) => b.errorRate - a.errorRate || b.errors - a.errors)
      .slice(0, limit),
    slowest: [...keys].sort((a, b) => b.averageLatencyMs - a.averageLatencyMs).slice(0, limit),
    averageLatencyMs,
  };
}

export interface DrillKey {
  key: string;
  /** Why it made the list: mistyped, or noticeably slower than the test's average. */
  reason: "errors" | "slow";
  /** "18% missed" or "1.6× slower". */
  detail: string;
}

/** Most keys a result hands to the practice page (letters only: what the drills can use). */
export const DRILL_KEYS_MAX = 4;

/**
 * The letters worth a drill after one test: the most mistyped first, then the clearly
 * slow ones (at least 1.25× the test's average time before a key). Each letter once,
 * whatever its case; keys that aren't letters (space, digits, punctuation) are left out.
 */
export function drillKeys(stats: Record<string, KeyStat>, limit = DRILL_KEYS_MAX): DrillKey[] {
  const { errors, slowest, averageLatencyMs } = keyBreakdown(stats, 12, 3);
  const picked = new Map<string, DrillKey>();
  const add = (key: string, entry: Omit<DrillKey, "key">) => {
    const letter = key.toLowerCase();
    if (!/^\p{L}$/u.test(letter) || picked.has(letter) || picked.size >= limit) return;
    picked.set(letter, { key: letter, ...entry });
  };
  for (const key of errors) {
    add(key.key, {
      reason: "errors",
      detail: `${String(Math.round(key.errorRate * 100))}% missed`,
    });
  }
  for (const key of slowest) {
    if (averageLatencyMs <= 0 || key.averageLatencyMs < averageLatencyMs * 1.25) break;
    add(key.key, {
      reason: "slow",
      detail: `${(key.averageLatencyMs / averageLatencyMs).toFixed(1)}× slower`,
    });
  }
  return [...picked.values()];
}

/** The letters that cost the most speed in a test, for the drills (which use letters only). */
export function costliestKeys(impact: WpmImpact, limit = DRILL_KEYS_MAX): DrillKey[] {
  return impact.keys
    .filter((key) => /^\p{L}$/u.test(key.key) && key.totalWpm >= 0.1)
    .slice(0, limit)
    .map((key) => ({
      key: key.key,
      reason: key.wrongWpm >= key.slowWpm ? "errors" : "slow",
      detail: `−${key.totalWpm.toFixed(1)} wpm`,
    }));
}

/** The practice page for a set of keys: `/practice?keys=fjk`. */
export function practiceHref(keys: readonly DrillKey[] | readonly string[]): string {
  const letters = keys.map((key) => (typeof key === "string" ? key : key.key)).join("");
  return `/practice?keys=${encodeURIComponent(letters)}`;
}

/**
 * The drill for one key of a result, started straight away: a letter gets a drill packed
 * with it, a digit the numbers drill, punctuation the punctuation drill. Null for keys no
 * drill works on.
 */
export function drillHrefForKey(char: string): string | null {
  const key = char.toLowerCase();
  if (/^\p{L}$/u.test(key)) return `/practice?keys=${encodeURIComponent(key)}&start=1`;
  if (/^\d$/.test(key)) return "/practice?drill=numbers&start=1";
  if (/^[.,;:'"!?()-]$/.test(key)) return "/practice?drill=punctuation&start=1";
  return null;
}
