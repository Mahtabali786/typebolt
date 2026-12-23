/**
 * Scoring formulas. Each function is the literal formula from docs/TYPING_ENGINE.md §5,
 * kept pure so the arithmetic can be verified in isolation.
 */

/** Characters per standard word, separators included. */
export const WORD_LENGTH = 5;

const MS_PER_MINUTE = 60_000;

function perMinute(count: number, durationMs: number): number {
  return durationMs > 0 ? count / (durationMs / MS_PER_MINUTE) : 0;
}

/** Net WPM: correct characters only. */
export function netWpm(correctChars: number, durationMs: number): number {
  return perMinute(correctChars / WORD_LENGTH, durationMs);
}

/** Raw WPM: every character keystroke, including ones later corrected. */
export function rawWpm(keystrokes: number, durationMs: number): number {
  return perMinute(keystrokes / WORD_LENGTH, durationMs);
}

export function charactersPerMinute(characters: number, durationMs: number): number {
  return perMinute(characters, durationMs);
}

/** Keystroke accuracy in percent; corrected mistakes count as errors. */
export function accuracy(correctKeystrokes: number, keystrokes: number): number {
  return keystrokes > 0 ? (100 * correctKeystrokes) / keystrokes : 0;
}

export function mean(values: readonly number[]): number {
  return values.length > 0 ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
}

/** Population standard deviation. */
export function standardDeviation(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const average = mean(values);
  return Math.sqrt(mean(values.map((value) => (value - average) ** 2)));
}

/**
 * Consistency of per-second raw speed: 100·(1 − tanh(c + c³/3 + c⁵/5)) with c = σ/μ.
 * 100 for perfectly even speed, falling smoothly towards 0 as variation grows.
 */
export function consistency(samples: readonly number[]): number {
  if (samples.length === 0) return 0;
  const average = mean(samples);
  if (average <= 0) return 0;
  const c = standardDeviation(samples) / average;
  return 100 * (1 - Math.tanh(c + c ** 3 / 3 + c ** 5 / 5));
}

/** Below either of these a run is junk (mashing, or nearly every letter wrong). */
export const MIN_COUNTED_WPM = 1;
export const MIN_COUNTED_ACCURACY = 50;

/**
 * Whether a finished run counts for personal bests, XP, badges and celebrations. It is
 * still saved either way.
 */
export function countsForRecords(result: { wpm: number; accuracy: number }): boolean {
  return result.wpm >= MIN_COUNTED_WPM && result.accuracy >= MIN_COUNTED_ACCURACY;
}
