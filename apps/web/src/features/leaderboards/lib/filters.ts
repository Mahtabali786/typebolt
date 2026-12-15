import {
  LANGUAGES,
  SPEED_BOARD_DURATIONS,
  SPEED_BOARD_WORD_COUNTS,
  type LanguageCode,
  type LeaderboardPeriod,
} from "@typinglab/shared";

/**
 * Leaderboard filters as the page holds them, and how they map onto API queries.
 * Kept out of the components so the rules (which lengths a mode allows, which filters a
 * board has) live in one place and can be tested.
 */

export type Scope = "global" | "friends";
export type RaceType = "all" | "RANKED" | "QUICK" | "PRIVATE";

export interface SpeedFilters {
  board: "speed";
  scope: Scope;
  period: LeaderboardPeriod;
  mode: "time" | "words";
  length: number;
  language: LanguageCode;
}

export interface RaceFilters {
  board: "races";
  scope: Scope;
  period: LeaderboardPeriod;
  type: RaceType;
  language: LanguageCode;
}

export interface RatingFilters {
  board: "rating";
  scope: Scope;
}

export type BoardFilters = SpeedFilters | RaceFilters | RatingFilters;
export type BoardName = BoardFilters["board"];

export const BOARD_OPTIONS = [
  { value: "speed", label: "Speed" },
  { value: "races", label: "Multiplayer" },
  { value: "rating", label: "Rating" },
] as const satisfies readonly { value: BoardName; label: string }[];

/**
 * The page's tabs. Three are boards; the period champions show the speed board for that
 * period under its leaders; competition champions and the hall of fame are lists of winners.
 */
export const TABS = [
  { id: "speed", label: "Speed Rankings", icon: "trophy" },
  { id: "races", label: "Multiplayer", icon: "gamepad" },
  { id: "rating", label: "Rating", icon: "star" },
  { id: "competition", label: "Competition Champions", icon: "crown" },
  { id: "day", label: "Daily Champions", icon: "calendar" },
  { id: "week", label: "Weekly Champions", icon: "calendar" },
  { id: "month", label: "Monthly Champions", icon: "crown" },
  { id: "hall", label: "Hall of Fame", icon: "laurel" },
] as const;
export type TabId = (typeof TABS)[number]["id"];

/** The board a tab shows, if any, with the filters it starts from. */
export function tabFilters(tab: TabId, scope: Scope): BoardFilters | null {
  switch (tab) {
    case "speed":
    case "races":
    case "rating":
      return defaultFilters(tab, scope);
    case "day":
    case "week":
    case "month":
      return { board: "speed", scope, period: tab, mode: "time", length: 60, language: "en" };
    case "competition":
    case "hall":
      return null;
  }
}

export const PERIOD_OPTIONS = [
  { value: "day", label: "Today" },
  { value: "week", label: "This week" },
  { value: "month", label: "This month" },
  { value: "all", label: "All time" },
] as const satisfies readonly { value: LeaderboardPeriod; label: string }[];

export const SCOPE_OPTIONS = [
  { value: "global", label: "Global" },
  { value: "friends", label: "Friends" },
] as const satisfies readonly { value: Scope; label: string }[];

export const RACE_TYPE_OPTIONS = [
  { value: "all", label: "All races" },
  { value: "RANKED", label: "Ranked" },
  { value: "QUICK", label: "Quick" },
  { value: "PRIVATE", label: "Private" },
] as const satisfies readonly { value: RaceType; label: string }[];

export const LANGUAGE_OPTIONS = Object.values(LANGUAGES).map((language) => ({
  value: language.code,
  label: language.name,
}));

export function lengthOptions(mode: SpeedFilters["mode"]) {
  return mode === "time"
    ? SPEED_BOARD_DURATIONS.map((seconds) => ({
        value: String(seconds),
        label: `${String(seconds)} s`,
      }))
    : SPEED_BOARD_WORD_COUNTS.map((words) => ({
        value: String(words),
        label: `${String(words)} words`,
      }));
}

/** Default filters for each board. */
export function defaultFilters(board: BoardName, scope: Scope = "global"): BoardFilters {
  switch (board) {
    case "speed":
      return { board, scope, period: "all", mode: "time", length: 60, language: "en" };
    case "races":
      return { board, scope, period: "month", type: "all", language: "en" };
    case "rating":
      return { board, scope };
  }
}

/** Switching mode keeps the length only if the new mode offers it. */
export function withMode(filters: SpeedFilters, mode: SpeedFilters["mode"]): SpeedFilters {
  const allowed: readonly number[] =
    mode === "time" ? SPEED_BOARD_DURATIONS : SPEED_BOARD_WORD_COUNTS;
  return {
    ...filters,
    mode,
    length: allowed.includes(filters.length) ? filters.length : mode === "time" ? 60 : 25,
  };
}

export function toQuery(filters: BoardFilters): Record<string, string | number> {
  const { board: _board, ...query } = filters;
  return query;
}
