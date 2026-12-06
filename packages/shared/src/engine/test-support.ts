import type { TypingEngine } from "./engine.js";

/** Backspace token for `typeKeys`. */
export const BS = "\b";
/** Ctrl+Backspace token for `typeKeys`. */
export const BS_WORD = "\u007f";

/**
 * Feeds keys to an engine at a fixed interval, starting at `start` (ms).
 * Returns the timestamp of the last key.
 */
export function typeKeys(
  engine: TypingEngine,
  keys: readonly string[],
  start = 0,
  step = 100,
): number {
  let at = start;
  keys.forEach((key, index) => {
    at = start + index * step;
    if (key === BS) engine.deleteBackward(at);
    else if (key === BS_WORD) engine.deleteWordBackward(at);
    else engine.insert(key, at);
  });
  return at;
}

/** Splits a string into one key per code point (each becomes a separate insert). */
export const keysOf = (text: string): string[] => Array.from(text);
