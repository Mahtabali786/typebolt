import { keyIsReady, rateMeasure, type KeyBenchmark, type RatedKey } from "@typinglab/shared";

export interface KeyChange {
  /** Percentage points; positive is better. */
  accuracy: number;
  /** Milliseconds; negative is faster. */
  responseMs: number;
  direction: "better" | "worse" | "same";
}

/** Smaller differences than these come and go with the text. */
const ACCURACY_NOISE = 1.5;
const RESPONSE_NOISE = 0.05;

/** A key's latest presses against the ones before them; null without enough of those. */
export function keyChange(key: Pick<RatedKey, "current" | "previous">): KeyChange | null {
  if (!key.previous) return null;
  const accuracy = key.current.accuracy - key.previous.accuracy;
  const responseMs = key.current.responseMs - key.previous.responseMs;
  const pace = key.previous.responseMs > 0 ? responseMs / key.previous.responseMs : 0;
  // Each counted in its own "noise" units, so a clear gain in one can outweigh a slip in the other.
  const gain = accuracy / ACCURACY_NOISE - pace / RESPONSE_NOISE;
  return { accuracy, responseMs, direction: gain >= 1 ? "better" : gain <= -1 ? "worse" : "same" };
}

/** How many keys are good enough for the benchmark now, and were before (same keys). */
export function readiness(rated: readonly RatedKey[], benchmark: KeyBenchmark) {
  const compared = rated.filter((key) => key.previous !== null);
  return {
    ready: rated.filter(keyIsReady).length,
    total: rated.length,
    compared: compared.length,
    comparedNow: compared.filter(keyIsReady).length,
    comparedBefore: compared.filter(
      (key) => key.previous && keyIsReady(rateMeasure(key.previous, benchmark)),
    ).length,
  };
}
