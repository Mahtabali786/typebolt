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
