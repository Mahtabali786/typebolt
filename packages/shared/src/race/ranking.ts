/**
 * Final race standings from server-scored results only. Client-reported progress is
 * never used. Order: completed the text, then net wpm, then accuracy (exact ties share a place); runs that did not
 * complete rank by correct characters; flagged runs, missing submissions and players
 * who left are unplaced at the bottom.
 */
export type RaceOutcome = "FINISHED" | "DNF" | "LEFT";

/**
 * How a room ranks its racers. "standard": as above. "sudden-death": the first mistake puts
 * a racer out; clean runs first, then how far each got before their mistake. "accuracy": the
 * most accurate first, speed only breaking ties.
 */
export const RACE_MODES = ["standard", "sudden-death", "accuracy", "knockout"] as const;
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
  /** Knockout or sudden death: when this racer went out (server time); null while still in. */
  outAt?: number | null;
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
  if (mode === "knockout") return rankKnockout(entries);
  if (mode === "sudden-death") return rankSuddenDeath(entries);
  const placed = entries
    .filter((entry) => !entry.left && entry.result?.verified === true)
    .sort((a, b) => {
      const x = a.result;
      const y = b.result;
      if (!x || !y) return 0;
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

/**
 * Sudden death: the first mistake puts a racer out at once. Those who stayed clean first
 * (ranked as a standard race among themselves), then those who went out, the furthest
 * before their mistake placed highest (a tie: whoever lasted longer). An out racer needs
 * no result: their run stopped at the mistake.
 */
function rankSuddenDeath(entries: readonly RaceEntry[]): RaceStanding[] {
  const isOut = (entry: RaceEntry) =>
    (entry.outAt !== null && entry.outAt !== undefined) ||
    (entry.cleanChars !== null && entry.cleanChars !== undefined);
  const survivors = rankRace(
    entries.filter((entry) => !isOut(entry)),
    "standard",
  );
  const placedSurvivors = survivors.filter((standing) => standing.place !== null);
  const out = entries
    .filter((entry) => isOut(entry) && !entry.left)
    .sort(
      (a, b) =>
        (b.cleanChars ?? 0) - (a.cleanChars ?? 0) ||
        (b.outAt ?? Number.MAX_SAFE_INTEGER) - (a.outAt ?? Number.MAX_SAFE_INTEGER),
    );
  const outStandings: RaceStanding[] = [];
  out.forEach((entry, index) => {
    const previous = out[index - 1];
    const tied =
      previous !== undefined &&
      (previous.cleanChars ?? 0) === (entry.cleanChars ?? 0) &&
      previous.outAt === entry.outAt;
    outStandings.push({
      key: entry.key,
      place: tied
        ? (outStandings[index - 1]?.place ?? placedSurvivors.length + index + 1)
        : placedSurvivors.length + index + 1,
      outcome: "DNF",
    });
  });
  const rest = survivors.filter((standing) => standing.place === null);
  const left = entries
    .filter((entry) => isOut(entry) && entry.left)
    .map((entry) => ({ key: entry.key, place: null, outcome: "LEFT" as const }));
  return [...placedSurvivors, ...outStandings, ...rest, ...left];
}

/**
 * Knockout: those never knocked out first (ranked as a standard race among themselves),
 * then the knocked out, the last to go placed highest. A knocked-out racer needs no result.
 */
function rankKnockout(entries: readonly RaceEntry[]): RaceStanding[] {
  const isOut = (entry: RaceEntry) => entry.outAt !== null && entry.outAt !== undefined;
  const survivors = rankRace(
    entries.filter((entry) => !isOut(entry)),
    "standard",
  );
  const placedSurvivors = survivors.filter((standing) => standing.place !== null);
  let next = placedSurvivors.length + 1;
  const knockedOut = entries
    .filter((entry) => isOut(entry) && !entry.left)
    .sort((a, b) => (b.outAt ?? 0) - (a.outAt ?? 0))
    .map((entry) => ({ key: entry.key, place: next++, outcome: "DNF" as const }));
  const rest = survivors.filter((standing) => standing.place === null);
  const left = entries
    .filter((entry) => isOut(entry) && entry.left)
    .map((entry) => ({ key: entry.key, place: null, outcome: "LEFT" as const }));
  return [...placedSurvivors, ...knockedOut, ...rest, ...left];
}

function sameResult(a: RaceEntry["result"], b: RaceEntry["result"]): boolean {
  if (!a || !b) return false;
  if (a.completed !== b.completed) return false;
  return a.completed
    ? a.wpm === b.wpm && a.accuracy === b.accuracy
    : a.correctChars === b.correctChars && a.accuracy === b.accuracy;
}
