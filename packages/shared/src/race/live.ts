import type { EngineSnapshot } from "../engine/types.js";

/**
 * Live race helpers shared by the server (which computes standings from validated
 * keystrokes) and the client (which reports progress).
 */

/** Characters typed so far: each passed word plus its separator, plus the current word. */
export function typedCharCount(snapshot: Pick<EngineSnapshot, "words" | "cursor">): number {
  let total = snapshot.cursor.char;
  for (let index = 0; index < snapshot.cursor.word; index++) {
    total += (snapshot.words[index]?.chars.length ?? 0) + 1;
  }
  return total;
}

export interface LiveEntry {
  key: string;
  /** 0–1 share of the text typed. */
  progress: number;
  wpm: number;
  /** Server time the text was completed, or null. */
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
