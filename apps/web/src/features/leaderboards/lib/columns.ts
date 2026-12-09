import type { RaceEntryDto, RatingEntry, SpeedEntry } from "@typinglab/shared";

import type { BoardName } from "./filters";

export type BoardEntry = SpeedEntry | RaceEntryDto | RatingEntry;

const dash = "–";
const date = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

/** Column headings after rank and player, per board. The first is the board's headline stat. */
export const STAT_HEADERS: Record<BoardName, readonly string[]> = {
  speed: ["WPM", "Accuracy", "Date"],
  races: ["Wins", "Races", "Win rate", "Podiums", "Avg WPM"],
  rating: ["Rating", "Tier", "Games"],
};

/** The formatted stat cells of one entry, matching `STAT_HEADERS`. */
export function statCells(entry: BoardEntry): string[] {
  if ("wpm" in entry) {
    return [entry.wpm.toFixed(1), `${entry.accuracy.toFixed(1)}%`, date(entry.achievedAt)];
  }
  if ("wins" in entry) {
    return [
      String(entry.wins),
      String(entry.races),
      `${entry.winRate.toFixed(0)}%`,
      String(entry.podiums),
      entry.averageWpm === null ? dash : entry.averageWpm.toFixed(1),
    ];
  }
  return [String(entry.rating), entry.tier, String(entry.gamesPlayed)];
}

/** The headline number and its unit, for the podium. */
export function headline(entry: BoardEntry): { value: string; unit: string; detail: string } {
  if ("wpm" in entry) {
    return {
      value: entry.wpm.toFixed(1),
      unit: "wpm",
      detail: `${entry.accuracy.toFixed(1)}% accuracy`,
    };
  }
  if ("wins" in entry) {
    return {
      value: String(entry.wins),
      unit: entry.wins === 1 ? "win" : "wins",
      detail: `${entry.winRate.toFixed(0)}% of ${String(entry.races)} races`,
    };
  }
  return {
    value: String(entry.rating),
    unit: "rating",
    detail: `${entry.tier} · ${String(entry.gamesPlayed)} games`,
  };
}
