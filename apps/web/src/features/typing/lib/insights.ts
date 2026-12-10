import type { KeyStat } from "@typinglab/shared";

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
