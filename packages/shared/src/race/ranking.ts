/**
 * Final race standings from server-scored results only. Client-reported progress is
 * never used. Order: completed the text, then net wpm, then accuracy; runs that did not
 * complete rank by correct characters; flagged runs, missing submissions and players
 * who left are unplaced at the bottom.
 */
export type RaceOutcome = "FINISHED" | "DNF" | "LEFT";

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
}

export interface RaceStanding {
  key: string;
  place: number | null;
  outcome: RaceOutcome;
}

export function rankRace(entries: readonly RaceEntry[]): RaceStanding[] {
  const placed = entries
    .filter((entry) => !entry.left && entry.result?.verified === true)
    .sort((a, b) => {
      const x = a.result;
      const y = b.result;
      if (!x || !y) return 0;
      if (x.completed !== y.completed) return x.completed ? -1 : 1;
      if (x.completed) return y.wpm - x.wpm || y.accuracy - x.accuracy;
      return y.correctChars - x.correctChars || y.accuracy - x.accuracy;
    });

  const standings: RaceStanding[] = placed.map((entry, index) => ({
    key: entry.key,
    place: index + 1,
    outcome: entry.result?.completed ? "FINISHED" : "DNF",
  }));
  for (const entry of entries) {
    if (placed.includes(entry)) continue;
    standings.push({ key: entry.key, place: null, outcome: entry.left ? "LEFT" : "DNF" });
  }
  return standings;
}
