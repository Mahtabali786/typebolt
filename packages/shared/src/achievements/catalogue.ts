import type { AchievementCategory } from "../constants/enums.js";

/**
 * The achievement catalogue and its rules (docs/RANKINGS.md §4). The seed writes the
 * catalogue to the database; the server evaluates these rules after every scored test and
 * every finished race. Only verified runs count.
 */

export type AchievementRule =
  /** Verified tests completed (any kind). */
  | { kind: "tests"; count: number }
  /** Races finished with a verified run. */
  | { kind: "races"; count: number }
  /** Races won against at least one other placed player. */
  | { kind: "wins"; count: number }
  /** Top three among at least three participants. */
  | { kind: "podiums"; count: number }
  | { kind: "personalBest" }
  /** One verified test at this net speed, lasting at least `minSeconds`. */
  | { kind: "wpm"; min: number; minSeconds: number }
  /** One verified test at this accuracy, with at least `minChars` correct characters. */
  | { kind: "accuracy"; min: number; minChars: number }
  /** Consecutive days (in the user's time zone) with at least one verified test. */
  | { kind: "streak"; days: number }
  /** One verified test this consistent, lasting at least `minSeconds`. */
  | { kind: "consistency"; min: number; minSeconds: number };

export interface AchievementDefinition {
  code: string;
  name: string;
  description: string;
  category: AchievementCategory;
  rule: AchievementRule;
  xpReward: number;
  isSecret?: boolean;
  sortOrder: number;
}

export const ACHIEVEMENT_CATALOGUE: readonly AchievementDefinition[] = [
  {
    code: "FIRST_TEST",
    name: "First steps",
    description: "Complete your first typing test.",
    category: "SPEED",
    rule: { kind: "tests", count: 1 },
    xpReward: 25,
    sortOrder: 10,
  },
  {
    code: "TESTS_100",
    name: "Hundred club",
    description: "Complete 100 typing tests.",
    category: "PRACTICE",
    rule: { kind: "tests", count: 100 },
    xpReward: 300,
    sortOrder: 15,
  },
  {
    code: "PERSONAL_BEST",
    name: "New record",
    description: "Set a personal best.",
    category: "SPEED",
    rule: { kind: "personalBest" },
    xpReward: 50,
    sortOrder: 20,
  },
  {
    code: "WPM_50",
    name: "Fifty",
    description: "Reach 50 wpm in a test of at least 15 seconds.",
    category: "SPEED",
    rule: { kind: "wpm", min: 50, minSeconds: 15 },
    xpReward: 75,
    sortOrder: 30,
  },
  {
    code: "WPM_75",
    name: "Seventy-five",
    description: "Reach 75 wpm in a test of at least 15 seconds.",
    category: "SPEED",
    rule: { kind: "wpm", min: 75, minSeconds: 15 },
    xpReward: 125,
    sortOrder: 40,
  },
  {
    code: "CENTURY",
    name: "Century",
    description: "Reach 100 wpm in a test of at least 15 seconds.",
    category: "SPEED",
    rule: { kind: "wpm", min: 100, minSeconds: 15 },
    xpReward: 200,
    sortOrder: 50,
  },
  {
    code: "CLUB_150",
    name: "150 club",
    description: "Reach 150 wpm in a test of at least 15 seconds.",
    category: "SPEED",
    rule: { kind: "wpm", min: 150, minSeconds: 15 },
    xpReward: 500,
    isSecret: true,
    sortOrder: 60,
  },
  {
    code: "ACCURACY_95",
    name: "Sharp",
    description: "Finish a test with at least 95% accuracy (50+ correct characters).",
    category: "ACCURACY",
    rule: { kind: "accuracy", min: 95, minChars: 50 },
    xpReward: 50,
    sortOrder: 70,
  },
  {
    code: "ACCURACY_98",
    name: "Precise",
    description: "Finish a test with at least 98% accuracy (100+ correct characters).",
    category: "ACCURACY",
    rule: { kind: "accuracy", min: 98, minChars: 100 },
    xpReward: 100,
    sortOrder: 80,
  },
  {
    code: "CLEAN_SHEET",
    name: "Clean sheet",
    description: "Finish a test with 100% accuracy (100+ correct characters).",
    category: "ACCURACY",
    rule: { kind: "accuracy", min: 100, minChars: 100 },
    xpReward: 150,
    sortOrder: 90,
  },
  {
    code: "STEADY",
    name: "Steady hands",
    description: "Type with at least 80% consistency for 30 seconds or more.",
    category: "CONSISTENCY",
    rule: { kind: "consistency", min: 80, minSeconds: 30 },
    xpReward: 75,
    sortOrder: 100,
  },
  {
    code: "METRONOME",
    name: "Metronome",
    description: "Type with at least 90% consistency for 60 seconds or more.",
    category: "CONSISTENCY",
    rule: { kind: "consistency", min: 90, minSeconds: 60 },
    xpReward: 200,
    sortOrder: 110,
  },
  {
    code: "STREAK_3",
    name: "Warming up",
    description: "Type on 3 days in a row.",
    category: "STREAK",
    rule: { kind: "streak", days: 3 },
    xpReward: 50,
    sortOrder: 120,
  },
  {
    code: "STREAK_7",
    name: "One week",
    description: "Type on 7 days in a row.",
    category: "STREAK",
    rule: { kind: "streak", days: 7 },
    xpReward: 150,
    sortOrder: 130,
  },
  {
    code: "THREE_WEEKS",
    name: "Three weeks",
    description: "Type on 21 days in a row.",
    category: "STREAK",
    rule: { kind: "streak", days: 21 },
    xpReward: 300,
    sortOrder: 140,
  },
  {
    code: "FIRST_RACE",
    name: "Off the line",
    description: "Finish your first multiplayer race.",
    category: "COMPETITION",
    rule: { kind: "races", count: 1 },
    xpReward: 50,
    sortOrder: 150,
  },
  {
    code: "FIRST_WIN",
    name: "First win",
    description: "Win a race against at least one other finisher.",
    category: "COMPETITION",
    rule: { kind: "wins", count: 1 },
    xpReward: 100,
    sortOrder: 160,
  },
  {
    code: "WINS_10",
    name: "Ten wins",
    description: "Win 10 races.",
    category: "COMPETITION",
    rule: { kind: "wins", count: 10 },
    xpReward: 300,
    sortOrder: 170,
  },
  {
    code: "PODIUM_5",
    name: "Podium ×5",
    description: "Finish in the top three of five races with three or more players.",
    category: "COMPETITION",
    rule: { kind: "podiums", count: 5 },
    xpReward: 250,
    sortOrder: 180,
  },
];

/** Progress target shown for counted achievements; null for one-shot ones. */
export function achievementTarget(rule: AchievementRule): number | null {
  switch (rule.kind) {
    case "tests":
    case "races":
    case "wins":
    case "podiums":
      return rule.count;
    case "streak":
      return rule.days;
    default:
      return null;
  }
}

/** What a verified, scored test contributes. */
/** The catalogue as stored rows (achievements table), for the seed and boot-time sync. */
export function catalogueRecords() {
  return ACHIEVEMENT_CATALOGUE.map((definition) => ({
    code: definition.code,
    name: definition.name,
    description: definition.description,
    category: definition.category,
    criteria: definition.rule,
    target: achievementTarget(definition.rule),
    xpReward: definition.xpReward,
    isSecret: definition.isSecret ?? false,
    sortOrder: definition.sortOrder,
  }));
}

export interface TestFacts {
  wpm: number;
  accuracy: number;
  consistency: number;
  durationMs: number;
  correctChars: number;
  isPersonalBest: boolean;
  /** Current daily streak including today. */
  streakDays: number;
}

/** What a finished race contributes to one participant. */
export interface RaceFacts {
  /** Finished the race with a verified run. */
  finished: boolean;
  place: number | null;
  placedPlayers: number;
  participants: number;
}

/**
 * The progress an event gives each achievement: `add` increments a counter, `set` raises it
 * to a value (streaks), `unlock` completes a one-shot achievement.
 */
export type ProgressUpdate =
  { code: string; add: number } | { code: string; set: number } | { code: string; unlock: true };

export function progressFromTest(
  facts: TestFacts,
  catalogue: readonly AchievementDefinition[] = ACHIEVEMENT_CATALOGUE,
): ProgressUpdate[] {
  const updates: ProgressUpdate[] = [];
  const seconds = facts.durationMs / 1000;
  for (const { code, rule } of catalogue) {
    switch (rule.kind) {
      case "tests":
        updates.push({ code, add: 1 });
        break;
      case "personalBest":
        if (facts.isPersonalBest) updates.push({ code, unlock: true });
        break;
      case "wpm":
        if (facts.wpm >= rule.min && seconds >= rule.minSeconds)
          updates.push({ code, unlock: true });
        break;
      case "accuracy":
        if (facts.accuracy >= rule.min && facts.correctChars >= rule.minChars) {
          updates.push({ code, unlock: true });
        }
        break;
      case "consistency":
        if (facts.consistency >= rule.min && seconds >= rule.minSeconds) {
          updates.push({ code, unlock: true });
        }
        break;
      case "streak":
        updates.push({ code, set: facts.streakDays });
        break;
      default:
        break;
    }
  }
  return updates;
}

export function progressFromRace(
  facts: RaceFacts,
  catalogue: readonly AchievementDefinition[] = ACHIEVEMENT_CATALOGUE,
): ProgressUpdate[] {
  const updates: ProgressUpdate[] = [];
  if (!facts.finished) return updates;
  const won = facts.place === 1 && facts.placedPlayers >= 2;
  const podium = facts.place !== null && facts.place <= 3 && facts.participants >= 3;
  for (const { code, rule } of catalogue) {
    if (rule.kind === "races") updates.push({ code, add: 1 });
    if (rule.kind === "wins" && won) updates.push({ code, add: 1 });
    if (rule.kind === "podiums" && podium) updates.push({ code, add: 1 });
  }
  return updates;
}

/**
 * The current streak: consecutive days with activity, ending today or yesterday (a streak
 * isn't broken until a whole day is missed). `days` are local ISO dates (YYYY-MM-DD).
 */
export function currentStreak(days: readonly string[], today: string): number {
  const active = new Set(days);
  const step = (day: string, by: number) => {
    const date = new Date(`${day}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + by);
    return date.toISOString().slice(0, 10);
  };
  let cursor = active.has(today) ? today : step(today, -1);
  let streak = 0;
  while (active.has(cursor)) {
    streak++;
    cursor = step(cursor, -1);
  }
  return streak;
}
