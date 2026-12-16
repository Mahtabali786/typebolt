import type { KeyAnalytics } from "@typinglab/shared";

/** Letters with enough presses to judge, the most missed first. */
export function weakestLetters(keys: readonly KeyAnalytics[], limit = 8): KeyAnalytics[] {
  const letters = new Map<string, KeyAnalytics>();
  for (const key of keys) {
    const letter = key.key.toLowerCase();
    if (!/^\p{L}$/u.test(letter)) continue;
    // Upper and lower case are the same key: merged.
    const seen = letters.get(letter);
    if (!seen) {
      letters.set(letter, { ...key, key: letter });
      continue;
    }
    const presses = seen.presses + key.presses;
    const errors = seen.errors + key.errors;
    letters.set(letter, {
      key: letter,
      presses,
      errors,
      accuracy: presses > 0 ? ((presses - errors) / presses) * 100 : 100,
      averageLatencyMs:
        presses > 0
          ? (seen.averageLatencyMs * seen.presses + key.averageLatencyMs * key.presses) / presses
          : 0,
    });
  }
  return [...letters.values()]
    .filter((key) => key.presses >= 10 && key.errors > 0)
    .sort((a, b) => a.accuracy - b.accuracy || b.presses - a.presses)
    .slice(0, limit);
}
