/**
 * Final race standings from server-scored results only. Client-reported progress is
 * never used. Order: completed the text, then net wpm, then accuracy (exact ties share a place); runs that did not
 * complete rank by correct characters; flagged runs, missing submissions and players
 * who left are unplaced at the bottom.
 */
export type RaceOutcome = "FINISHED" | "DNF" | "LEFT";

/**
 * How a room ranks its racers. "standard": as above. "sudden-death": how far each got
 * before their first mistake (a clean run all the way, then by speed). "accuracy": the
 * most accurate first, speed only breaking ties.
 */
export const RACE_MODES = ["standard", "sudden-death", "accuracy"] as const;
export type RaceMode = (typeof RACE_MODES)[number];

export interface RaceEntry {
  key: string;
  /** Null when no verified result arrived. */
  result: {
    wpm: number;
    accuracy: number;
    correctChars: number;
    completed: boolean;
    verified: boolean;
  } | null;
  left: boolean;
  /**
   * Sudden death: characters typed before the first mistake (from the server's replay of
   * the keystrokes); null when the run had none.
   */
  cleanChars?: number | null;
}

export interface RaceStanding {
  key: string;
  place: number | null;
  outcome: RaceOutcome;
}

export function rankRace(
  entries: readonly RaceEntry[],
  mode: RaceMode = "standard",
): RaceStanding[] {
  const placed = entries
    .filter((entry) => !entry.left && entry.result?.verified === true)
    .sort((a, b) => {
      const x = a.result;
      const y = b.result;
      if (!x || !y) return 0;
      if (mode === "sudden-death") {
        // Clean all the way beats any mistake; otherwise, further before the first one.
        const reach = (entry: RaceEntry) =>
          entry.cleanChars ??
          (entry.result?.completed ? Number.MAX_SAFE_INTEGER : (entry.result?.correctChars ?? 0));
        return reach(b) - reach(a) || y.wpm - x.wpm;
      }
      if (mode === "accuracy" && x.completed === y.completed) {
        return y.accuracy - x.accuracy || y.wpm - x.wpm;
      }
      if (x.completed !== y.completed) return x.completed ? -1 : 1;
      if (x.completed) return y.wpm - x.wpm || y.accuracy - x.accuracy;
      return y.correctChars - x.correctChars || y.accuracy - x.accuracy;
    });

  // Exact ties share a place ("1, 1, 3"): in ratings they are draws.
  const standings: RaceStanding[] = [];
  placed.forEach((entry, index) => {
    const previous = placed[index - 1];
    const tied = previous && sameResult(previous.result, entry.result);
    standings.push({
      key: entry.key,
      place: tied ? (standings[index - 1]?.place ?? index + 1) : index + 1,
      outcome: entry.result?.completed ? "FINISHED" : "DNF",
    });
  });
  for (const entry of entries) {
    if (placed.includes(entry)) continue;
    standings.push({ key: entry.key, place: null, outcome: entry.left ? "LEFT" : "DNF" });
  }
  return standings;
}

function sameResult(a: RaceEntry["result"], b: RaceEntry["result"]): boolean {
  if (!a || !b) return false;
  if (a.completed !== b.completed) return false;
  return a.completed
    ? a.wpm === b.wpm && a.accuracy === b.accuracy
    : a.correctChars === b.correctChars && a.accuracy === b.accuracy;
}
