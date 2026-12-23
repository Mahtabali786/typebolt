import {
  graphemes,
  standardDeviation,
  type EngineEvent,
  type TypingResult,
} from "@typinglab/shared";

/**
 * Anti-cheat heuristics for a submitted test (ARCHITECTURE.md §8.1). They never change the
 * score; they decide whether a result is trusted for personal records (and later, public
 * boards). False positives are possible, so flagged results are kept and can be reviewed.
 */

export const INTEGRITY_FLAGS = {
  PASTE: "PASTE_DETECTED",
  AUTOCORRECT: "AUTOCORRECT_DETECTED",
  UNTRUSTED: "UNTRUSTED_EVENTS",
  TIMING: "TIMING_IMPOSSIBLE",
  UNIFORM: "UNIFORM_INTERVALS",
  BULK: "BULK_INSERT",
  SPEED: "SPEED_OUTLIER",
} as const;

/**
 * Marks a test typed before sign-up and moved from the browser. The server re-scored it but
 * never issued it, so it counts in the player's own history and key statistics only: not on
 * leaderboards or the public profile, nor for records, streaks or achievements.
 */
export const GUEST_IMPORT_FLAG = "GUEST_IMPORT";

/** Faster than any recorded sustained human typing. */
const MAX_PLAUSIBLE_WPM = 250;
/** Allowance for clock and network differences when comparing durations. */
const TIMING_TOLERANCE_MS = 2000;
/** Below this spread across 50+ keystrokes, intervals are machine-like. */
const MIN_HUMAN_INTERVAL_SPREAD_MS = 3;
/** A single insert longer than this is a paste, not a keystroke or a typical IME commit. */
const MAX_INSERT_CHARACTERS = 40;

export interface IntegrityInput {
  result: Pick<TypingResult, "wpm" | "durationMs">;
  events: readonly EngineEvent[];
  clientFlags: readonly string[];
  /** Wall-clock time between issuing the test and receiving the submission. */
  wallClockMs: number;
}

export function assessIntegrity({
  result,
  events,
  clientFlags,
  wallClockMs,
}: IntegrityInput): string[] {
  const flags = new Set<string>();
  if (clientFlags.includes("paste")) flags.add(INTEGRITY_FLAGS.PASTE);
  if (clientFlags.includes("autocorrect")) flags.add(INTEGRITY_FLAGS.AUTOCORRECT);
  if (clientFlags.includes("untrusted")) flags.add(INTEGRITY_FLAGS.UNTRUSTED);

  // The test cannot have lasted longer than the time since it was issued.
  if (result.durationMs > wallClockMs + TIMING_TOLERANCE_MS) flags.add(INTEGRITY_FLAGS.TIMING);
  if (result.wpm > MAX_PLAUSIBLE_WPM) flags.add(INTEGRITY_FLAGS.SPEED);

  const inserts = events.filter(
    (event): event is Extract<EngineEvent, { type: "insert" }> => event.type === "insert",
  );
  if (inserts.some((event) => graphemes(event.text).length > MAX_INSERT_CHARACTERS)) {
    flags.add(INTEGRITY_FLAGS.BULK);
  }
  if (inserts.length >= 50) {
    const intervals = inserts
      .slice(1)
      .map((event, index) => event.at - (inserts[index]?.at ?? event.at));
    if (standardDeviation(intervals) < MIN_HUMAN_INTERVAL_SPREAD_MS)
      flags.add(INTEGRITY_FLAGS.UNIFORM);
  }
  return [...flags];
}

/**
 * Review-only rhythm checks (ranked races): they never void a result, they ask a moderator
 * to look. A script with random delays passes the checks above; people differ from it in
 * two ways measured here.
 */
export const RHYTHM_FLAGS = {
  /** Keystroke gaps far more even than any person's. */
  REGULAR: "RHYTHM_REGULAR",
  /** No letter-pair pattern: people type "th" and "qz" at consistently different speeds. */
  NO_PATTERN: "RHYTHM_NO_PATTERN",
} as const;

/** Keystrokes needed before the rhythm says anything. */
const RHYTHM_MIN_GAPS = 60;
/** Gaps longer than this are pauses (reading, a stumble), not rhythm. */
const RHYTHM_PAUSE_MS = 1500;
/** People's keystroke gaps vary by a third or more of their average; scripts much less. */
const MIN_HUMAN_RHYTHM_CV = 0.15;
/** Letter pairs seen this often, and this many of them, to compare their speeds. */
const PAIR_MIN_SAMPLES = 3;
const PAIR_MIN_KINDS = 8;
/**
 * Spread of the pairs' average speeds against what chance alone gives. Random delays sit
 * near 1; people's well above (some pairs are always quick, others always slow).
 */
const MIN_HUMAN_PAIR_RATIO = 1.3;

export function reviewRhythm(events: readonly EngineEvent[]): string[] {
  const inserts = events.filter(
    (event): event is Extract<EngineEvent, { type: "insert" }> => event.type === "insert",
  );
  const gaps: { pair: string; ms: number }[] = [];
  for (let index = 1; index < inserts.length; index++) {
    const before = inserts[index - 1];
    const after = inserts[index];
    if (!before || !after) continue;
    const ms = after.at - before.at;
    if (ms <= 0 || ms > RHYTHM_PAUSE_MS) continue;
    gaps.push({ pair: `${before.text}${after.text}`.toLowerCase(), ms });
  }
  if (gaps.length < RHYTHM_MIN_GAPS) return [];
  const flags: string[] = [];
  const all = gaps.map((gap) => gap.ms);
  const mean = all.reduce((sum, ms) => sum + ms, 0) / all.length;
  if (mean > 0 && standardDeviation(all) / mean < MIN_HUMAN_RHYTHM_CV) {
    flags.push(RHYTHM_FLAGS.REGULAR);
  }

  const pairs = new Map<string, number[]>();
  for (const gap of gaps) pairs.set(gap.pair, [...(pairs.get(gap.pair) ?? []), gap.ms]);
  const groups = [...pairs.values()].filter((times) => times.length >= PAIR_MIN_SAMPLES);
  if (groups.length >= PAIR_MIN_KINDS) {
    const average = (values: readonly number[]) =>
      values.reduce((sum, value) => sum + value, 0) / values.length;
    const means = groups.map(average);
    const between = standardDeviation(means) ** 2;
    // What the pair averages would spread by if every gap were the same random draw.
    const chance = average(groups.map((times) => standardDeviation(times) ** 2 / times.length));
    if (chance > 0 && between / chance < MIN_HUMAN_PAIR_RATIO) flags.push(RHYTHM_FLAGS.NO_PATTERN);
  }
  return flags;
}
