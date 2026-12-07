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
