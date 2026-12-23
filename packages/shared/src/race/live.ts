import type { EngineSnapshot } from "../engine/types.js";

/**
 * Live race helpers shared by the server (which computes standings from validated
 * keystrokes) and the client (which reports progress).
 */

/**
 * Where the typist is in the text, in its characters: each passed word plus its separator,
 * plus the current word up to the caret. Extra letters typed past a word's end don't count:
 * they don't take anyone further through the text.
 */
export function typedCharCount(snapshot: Pick<EngineSnapshot, "words" | "cursor">): number {
  const length = (index: number) =>
    snapshot.words[index]?.chars.filter((char) => char.state !== "extra").length ?? 0;
  let total = Math.min(snapshot.cursor.char, length(snapshot.cursor.word));
  for (let index = 0; index < snapshot.cursor.word; index++) total += length(index) + 1;
  return total;
}

/**
 * Reaching the end of the text counts as finishing only with at least this share of its
 * characters typed right. Racing to the end on wrong words isn't a finish: such a run ranks
 * by the text it got right, below everyone who finished.
 */
export const FINISH_MIN_CORRECT = 0.9;

/** Whether a run that reached the end of a text of `textChars` characters counts as finished. */
export function finishedFairly(correctChars: number, textChars: number): boolean {
  return textChars > 0 && correctChars >= Math.ceil(textChars * FINISH_MIN_CORRECT);
}

export interface LiveEntry {
  key: string;
  /** 0–1 share of the text typed right. */
  progress: number;
  wpm: number;
  /** Server time the text was completed (with enough of it right), or null. */
  finishedAt: number | null;
}

/**
 * Live race positions: players who completed the text first (earliest first), then by
 * progress, then by speed. Display only; the final ranking comes from scored submissions.
 */
export function livePositions(entries: readonly LiveEntry[]): Map<string, number> {
  const ordered = [...entries].sort((a, b) => {
    if ((a.finishedAt === null) !== (b.finishedAt === null)) return a.finishedAt === null ? 1 : -1;
    if (a.finishedAt !== null && b.finishedAt !== null && a.finishedAt !== b.finishedAt) {
      return a.finishedAt - b.finishedAt;
    }
    return b.progress - a.progress || b.wpm - a.wpm;
  });
  return new Map(ordered.map((entry, index) => [entry.key, index + 1]));
}
