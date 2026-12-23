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
  /** Personal bests set, counted. */
  | { kind: "personalBests"; count: number }
  /** One verified test at this net speed, lasting at least `minSeconds`. */
  | { kind: "wpm"; min: number; minSeconds: number }
  /** One verified test at this accuracy, with at least `minChars` correct characters. */
  | { kind: "accuracy"; min: number; minChars: number }
  /** Consecutive days (in the user's time zone) with at least one verified test. */
  | { kind: "streak"; days: number }
  /** One verified test this consistent, lasting at least `minSeconds`. */
  | { kind: "consistency"; min: number; minSeconds: number }
  /** Time spent in verified tests, in minutes (progress is kept in seconds). */
  | { kind: "practiceMinutes"; minutes: number }
  /** Distinct daily or weekly challenges passed (any period when omitted). */
  | { kind: "challenges"; count: number; period?: "DAILY" | "WEEKLY" }
  /** Academy lessons completed. */
  | { kind: "lessons"; count: number }
  /** A competitive rating at least this high, in any season. */
  | { kind: "rating"; min: number }
  /** A progression level reached (levels come from XP). */
  | { kind: "level"; level: number }
  /** Every one of these other achievements unlocked. */
  | { kind: "collection"; codes: readonly string[] };

/** How hard a reward is to get, from most to least common. */
export const RARITIES = ["common", "uncommon", "rare", "epic", "legendary", "mythic"] as const;
export type Rarity = (typeof RARITIES)[number];

/** Badges mark skills, trophies mark climbs (in metal tiers), medals mark feats. */
export type RewardKind = "badge" | "trophy" | "medal" | "crown";

/** Trophy metals, lowest first. */
export const TROPHY_TIERS = [
  "bronze",
  "silver",
  "gold",
  "platinum",
  "diamond",
  "legendary",
] as const;
export type TrophyTier = (typeof TROPHY_TIERS)[number];

/** The symbol drawn on a reward. */
export type RewardGlyph =
  | "bolt"
  | "target"
  | "wave"
  | "flame"
  | "keys"
  | "flag"
  | "crown"
  | "star"
  | "book"
  | "hourglass"
  | "calendar"
  | "laurel"
  | "gem"
  | "chevrons"
  | "podium"
  | "spark";

/** The gallery's sections, in display order. */
export const ACHIEVEMENT_GROUPS = [
  { id: "speed", label: "Speed" },
  { id: "accuracy", label: "Accuracy" },
  { id: "consistency", label: "Consistency" },
  { id: "daily", label: "Daily practice" },
  { id: "milestones", label: "Milestones" },
  { id: "records", label: "Personal records" },
  { id: "challenges", label: "Challenges" },
  { id: "competition", label: "Competition" },
  { id: "academy", label: "Academy" },
  { id: "ranks", label: "Ranks" },
  { id: "ultimate", label: "Ultimate" },
] as const;
export type AchievementGroup = (typeof ACHIEVEMENT_GROUPS)[number]["id"];

/** How a reward looks: its shape, metal or rarity, symbol and engraving. */
export interface RewardArt {
  kind: RewardKind;
  rarity: Rarity;
  glyph: RewardGlyph;
  /** Trophies only: the metal. */
  tier?: TrophyTier;
  /** A short engraving, e.g. "100" or "7d". */
  mark?: string;
}

export interface AchievementDefinition extends RewardArt {
  code: string;
  name: string;
  description: string;
  category: AchievementCategory;
  group: AchievementGroup;
  rule: AchievementRule;
  xpReward: number;
  isSecret?: boolean;
  sortOrder: number;
}

let order = 0;
/** Catalogue entries in display order (sortOrder is their position). */
function define(entry: Omit<AchievementDefinition, "sortOrder">): AchievementDefinition {
  order += 10;
  return { ...entry, sortOrder: order };
}

const speed = (
  code: string,
  name: string,
  wpm: number,
  tier: TrophyTier,
  rarity: Rarity,
  xpReward: number,
  isSecret = false,
) =>
  define({
    code,
    name,
    description: `Reach ${String(wpm)} wpm in a test of at least 15 seconds.`,
    category: "SPEED",
    group: "speed",
    rule: { kind: "wpm", min: wpm, minSeconds: 15 },
    kind: "trophy",
    tier,
    rarity,
    glyph: "bolt",
    mark: String(wpm),
    xpReward,
    ...(isSecret ? { isSecret } : {}),
  });

const streak = (code: string, name: string, days: number, rarity: Rarity, xpReward: number) =>
  define({
    code,
    name,
    description: `Type on ${String(days)} days in a row.`,
    category: "STREAK",
    group: "daily",
    rule: { kind: "streak", days },
    kind: "medal",
    rarity,
    glyph: days >= 30 ? "calendar" : "flame",
    mark: `${String(days)}d`,
    xpReward,
  });

const volume = (
  code: string,
  name: string,
  count: number,
  tier: TrophyTier,
  rarity: Rarity,
  xpReward: number,
) =>
  define({
    code,
    name,
    description: `Complete ${count.toLocaleString("en")} typing tests.`,
    category: "PRACTICE",
    group: "milestones",
    rule: { kind: "tests", count },
    kind: "trophy",
    tier,
    rarity,
    glyph: "keys",
    mark: count >= 1000 ? `${String(count / 1000)}k` : String(count),
    xpReward,
  });

const hours = (code: string, name: string, hoursTyped: number, rarity: Rarity, xp: number) =>
  define({
    code,
    name,
    description: `Spend ${String(hoursTyped)} hour${hoursTyped === 1 ? "" : "s"} typing in tests.`,
    category: "PRACTICE",
    group: "milestones",
    rule: { kind: "practiceMinutes", minutes: hoursTyped * 60 },
    kind: "badge",
    rarity,
    glyph: "hourglass",
    mark: `${String(hoursTyped)}h`,
    xpReward: xp,
  });

const rating = (
  code: string,
  name: string,
  min: number,
  tier: TrophyTier,
  rarity: Rarity,
  xpReward: number,
) =>
  define({
    code,
    name,
    description: `Reach a ${String(min)} rating in ranked races in any season.`,
    category: "COMPETITION",
    group: "competition",
    rule: { kind: "rating", min },
    kind: "trophy",
    tier,
    rarity,
    glyph: "chevrons",
    mark: String(min),
    xpReward,
  });

const rank = (code: string, name: string, level: number, rarity: Rarity, xpReward: number) =>
  define({
    code,
    name,
    description: `Reach level ${String(level)}: the ${name} rank.`,
    category: "PRACTICE",
    group: "ranks",
    rule: { kind: "level", level },
    kind: "badge",
    rarity,
    glyph: "chevrons",
    mark: String(level),
    xpReward,
  });

/**
 * The ultimate reward needs the best of every discipline: speed, accuracy, rhythm, a long
 * streak, volume, racing, challenges and the top rank.
 */
export const ULTIMATE_REQUIREMENTS = [
  "CENTURY",
  "CLEAN_SHEET",
  "METRONOME",
  "STREAK_100",
  "TESTS_1000",
  "WINS_50",
  "DAILY_50",
  "RANK_GRANDMASTER",
] as const;

export const ACHIEVEMENT_CATALOGUE: readonly AchievementDefinition[] = [
  // --- Speed: trophies in rising metals ---------------------------------------------------
  speed("WPM_30", "Off the mark", 30, "bronze", "common", 40),
  speed("WPM_50", "Fifty", 50, "silver", "uncommon", 75),
  speed("WPM_75", "Seventy-five", 75, "gold", "rare", 125),
  speed("CENTURY", "Century", 100, "platinum", "epic", 200),
  speed("WPM_125", "Blur", 125, "diamond", "epic", 350),
  speed("CLUB_150", "150 club", 150, "legendary", "legendary", 500, true),
  speed("WPM_200", "Lightspeed", 200, "legendary", "mythic", 1000, true),

  // --- Accuracy ---------------------------------------------------------------------------
  define({
    code: "ACCURACY_95",
    name: "Sharp",
    description: "Finish a test with at least 95% accuracy (50+ correct characters).",
    category: "ACCURACY",
    group: "accuracy",
    rule: { kind: "accuracy", min: 95, minChars: 50 },
    kind: "badge",
    rarity: "common",
    glyph: "target",
    mark: "95",
    xpReward: 50,
  }),
  define({
    code: "ACCURACY_98",
    name: "Precise",
    description: "Finish a test with at least 98% accuracy (100+ correct characters).",
    category: "ACCURACY",
    group: "accuracy",
    rule: { kind: "accuracy", min: 98, minChars: 100 },
    kind: "badge",
    rarity: "uncommon",
    glyph: "target",
    mark: "98",
    xpReward: 100,
  }),
  define({
    code: "CLEAN_SHEET",
    name: "Clean sheet",
    description: "Finish a test with 100% accuracy (100+ correct characters).",
    category: "ACCURACY",
    group: "accuracy",
    rule: { kind: "accuracy", min: 100, minChars: 100 },
    kind: "badge",
    rarity: "rare",
    glyph: "target",
    mark: "100",
    xpReward: 150,
  }),
  define({
    code: "FLAWLESS",
    name: "Flawless",
    description: "Finish a test with 100% accuracy and 300+ correct characters.",
    category: "ACCURACY",
    group: "accuracy",
    rule: { kind: "accuracy", min: 100, minChars: 300 },
    kind: "badge",
    rarity: "epic",
    glyph: "gem",
    xpReward: 300,
  }),

  // --- Consistency ------------------------------------------------------------------------
  define({
    code: "STEADY",
    name: "Steady hands",
    description: "Type with at least 80% consistency for 30 seconds or more.",
    category: "CONSISTENCY",
    group: "consistency",
    rule: { kind: "consistency", min: 80, minSeconds: 30 },
    kind: "badge",
    rarity: "uncommon",
    glyph: "wave",
    mark: "80",
    xpReward: 75,
  }),
  define({
    code: "METRONOME",
    name: "Metronome",
    description: "Type with at least 90% consistency for 60 seconds or more.",
    category: "CONSISTENCY",
    group: "consistency",
    rule: { kind: "consistency", min: 90, minSeconds: 60 },
    kind: "badge",
    rarity: "rare",
    glyph: "wave",
    mark: "90",
    xpReward: 200,
  }),
  define({
    code: "CLOCKWORK",
    name: "Clockwork",
    description: "Type with at least 95% consistency for 60 seconds or more.",
    category: "CONSISTENCY",
    group: "consistency",
    rule: { kind: "consistency", min: 95, minSeconds: 60 },
    kind: "badge",
    rarity: "epic",
    glyph: "wave",
    mark: "95",
    xpReward: 350,
  }),

  // --- Daily practice: streak medals ------------------------------------------------------
  streak("STREAK_3", "Warming up", 3, "common", 50),
  streak("STREAK_7", "One week", 7, "uncommon", 150),
  streak("THREE_WEEKS", "Three weeks", 21, "rare", 300),
  streak("STREAK_30", "Month of keys", 30, "epic", 500),
  streak("STREAK_100", "Hundred days", 100, "legendary", 1500),
  streak("STREAK_365", "Year of the keyboard", 365, "mythic", 5000),

  // --- Milestones: volume trophies and practice time --------------------------------------
  define({
    code: "FIRST_TEST",
    name: "First steps",
    description: "Complete your first typing test.",
    category: "SPEED",
    group: "milestones",
    rule: { kind: "tests", count: 1 },
    kind: "badge",
    rarity: "common",
    glyph: "spark",
    xpReward: 25,
  }),
  volume("TESTS_10", "Getting going", 10, "bronze", "common", 60),
  volume("TESTS_100", "Hundred club", 100, "silver", "uncommon", 300),
  volume("TESTS_500", "Five hundred", 500, "gold", "rare", 600),
  volume("TESTS_1000", "Thousand strong", 1000, "platinum", "epic", 1000),
  volume("TESTS_2500", "Unstoppable", 2500, "diamond", "legendary", 2000),
  hours("TIME_1H", "First hour", 1, "common", 50),
  hours("TIME_10H", "Ten hours", 10, "rare", 300),
  hours("TIME_50H", "Fifty hours", 50, "epic", 1000),
  hours("TIME_100H", "Hundred hours", 100, "legendary", 2000),

  // --- Personal records -------------------------------------------------------------------
  define({
    code: "PERSONAL_BEST",
    name: "New record",
    description: "Set a personal best.",
    category: "SPEED",
    group: "records",
    rule: { kind: "personalBest" },
    kind: "medal",
    rarity: "common",
    glyph: "star",
    xpReward: 50,
  }),
  define({
    code: "RECORDS_10",
    name: "Record breaker",
    description: "Set 10 personal bests.",
    category: "SPEED",
    group: "records",
    rule: { kind: "personalBests", count: 10 },
    kind: "medal",
    rarity: "uncommon",
    glyph: "star",
    mark: "10",
    xpReward: 150,
  }),
  define({
    code: "RECORDS_50",
    name: "Relentless",
    description: "Set 50 personal bests.",
    category: "SPEED",
    group: "records",
    rule: { kind: "personalBests", count: 50 },
    kind: "medal",
    rarity: "epic",
    glyph: "star",
    mark: "50",
    xpReward: 600,
  }),

  // --- Challenges: daily and weekly -------------------------------------------------------
  define({
    code: "CHALLENGER",
    name: "Challenger",
    description: "Pass your first daily or weekly challenge.",
    category: "PRACTICE",
    group: "challenges",
    rule: { kind: "challenges", count: 1 },
    kind: "medal",
    rarity: "common",
    glyph: "calendar",
    xpReward: 50,
  }),
  define({
    code: "DAILY_10",
    name: "Daily devotee",
    description: "Pass 10 daily challenges.",
    category: "PRACTICE",
    group: "challenges",
    rule: { kind: "challenges", count: 10, period: "DAILY" },
    kind: "medal",
    rarity: "rare",
    glyph: "calendar",
    mark: "10",
    xpReward: 300,
  }),
  define({
    code: "DAILY_50",
    name: "Daily legend",
    description: "Pass 50 daily challenges.",
    category: "PRACTICE",
    group: "challenges",
    rule: { kind: "challenges", count: 50, period: "DAILY" },
    kind: "medal",
    rarity: "epic",
    glyph: "calendar",
    mark: "50",
    xpReward: 1000,
  }),
  define({
    code: "WEEKLY_4",
    name: "Weekly warrior",
    description: "Pass 4 weekly challenges.",
    category: "PRACTICE",
    group: "challenges",
    rule: { kind: "challenges", count: 4, period: "WEEKLY" },
    kind: "medal",
    rarity: "rare",
    glyph: "laurel",
    mark: "4",
    xpReward: 300,
  }),
  define({
    code: "WEEKLY_25",
    name: "Season survivor",
    description: "Pass 25 weekly challenges.",
    category: "PRACTICE",
    group: "challenges",
    rule: { kind: "challenges", count: 25, period: "WEEKLY" },
    kind: "medal",
    rarity: "legendary",
    glyph: "laurel",
    mark: "25",
    xpReward: 1500,
  }),

  // --- Competition: race medals and rating trophies ---------------------------------------
  define({
    code: "FIRST_RACE",
    name: "Off the line",
    description: "Finish your first multiplayer race.",
    category: "COMPETITION",
    group: "competition",
    rule: { kind: "races", count: 1 },
    kind: "medal",
    rarity: "common",
    glyph: "flag",
    xpReward: 50,
  }),
  define({
    code: "RACES_50",
    name: "Regular racer",
    description: "Finish 50 races.",
    category: "COMPETITION",
    group: "competition",
    rule: { kind: "races", count: 50 },
    kind: "medal",
    rarity: "uncommon",
    glyph: "flag",
    mark: "50",
    xpReward: 250,
  }),
  define({
    code: "FIRST_WIN",
    name: "First win",
    description: "Win a race against at least one other finisher.",
    category: "COMPETITION",
    group: "competition",
    rule: { kind: "wins", count: 1 },
    kind: "medal",
    rarity: "uncommon",
    glyph: "crown",
    xpReward: 100,
  }),
  define({
    code: "WINS_10",
    name: "Ten wins",
    description: "Win 10 races.",
    category: "COMPETITION",
    group: "competition",
    rule: { kind: "wins", count: 10 },
    kind: "medal",
    rarity: "rare",
    glyph: "crown",
    mark: "10",
    xpReward: 300,
  }),
  define({
    code: "WINS_50",
    name: "Champion",
    description: "Win 50 races.",
    category: "COMPETITION",
    group: "competition",
    rule: { kind: "wins", count: 50 },
    kind: "medal",
    rarity: "epic",
    glyph: "crown",
    mark: "50",
    xpReward: 1000,
  }),
  define({
    code: "PODIUM_5",
    name: "Podium ×5",
    description: "Finish in the top three of five races with three or more players.",
    category: "COMPETITION",
    group: "competition",
    rule: { kind: "podiums", count: 5 },
    kind: "medal",
    rarity: "uncommon",
    glyph: "podium",
    mark: "5",
    xpReward: 250,
  }),
  define({
    code: "PODIUM_50",
    name: "Podium regular",
    description: "Finish in the top three of 50 races with three or more players.",
    category: "COMPETITION",
    group: "competition",
    rule: { kind: "podiums", count: 50 },
    kind: "medal",
    rarity: "epic",
    glyph: "podium",
    mark: "50",
    xpReward: 800,
  }),
  rating("RATING_SILVER", "Silver league", 1200, "silver", "uncommon", 150),
  rating("RATING_GOLD", "Gold league", 1400, "gold", "rare", 300),
  rating("RATING_PLATINUM", "Platinum league", 1600, "platinum", "epic", 600),
  rating("RATING_DIAMOND", "Diamond league", 1800, "diamond", "legendary", 1200),
  rating("RATING_MASTER", "Master league", 2000, "legendary", "mythic", 2500),

  // --- Academy ----------------------------------------------------------------------------
  define({
    code: "LESSON_1",
    name: "First lesson",
    description: "Complete your first academy lesson.",
    category: "ACADEMY",
    group: "academy",
    rule: { kind: "lessons", count: 1 },
    kind: "badge",
    rarity: "common",
    glyph: "book",
    xpReward: 40,
  }),
  define({
    code: "LESSONS_10",
    name: "Studious",
    description: "Complete 10 academy lessons.",
    category: "ACADEMY",
    group: "academy",
    rule: { kind: "lessons", count: 10 },
    kind: "badge",
    rarity: "uncommon",
    glyph: "book",
    mark: "10",
    xpReward: 200,
  }),
  define({
    code: "LESSONS_40",
    name: "Graduate",
    description: "Complete 40 academy lessons: a whole course's worth.",
    category: "ACADEMY",
    group: "academy",
    rule: { kind: "lessons", count: 40 },
    kind: "badge",
    rarity: "epic",
    glyph: "book",
    mark: "40",
    xpReward: 800,
  }),

  // --- Ranks: one insignia per rank reached -----------------------------------------------
  rank("RANK_INTERMEDIATE", "Intermediate", 6, "uncommon", 100),
  rank("RANK_ADVANCED", "Advanced", 11, "rare", 250),
  rank("RANK_EXPERT", "Expert", 16, "epic", 500),
  rank("RANK_MASTER", "Master", 21, "legendary", 1000),
  rank("RANK_GRANDMASTER", "Grandmaster", 26, "mythic", 2000),

  // --- The ultimate reward ----------------------------------------------------------------
  define({
    code: "KEYMASTER",
    name: "The Keymaster",
    description:
      "Master every discipline: Century, Clean sheet, Metronome, Hundred days, Thousand strong, Champion, Daily legend and Grandmaster.",
    category: "PRACTICE",
    group: "ultimate",
    rule: { kind: "collection", codes: ULTIMATE_REQUIREMENTS },
    kind: "crown",
    rarity: "mythic",
    glyph: "crown",
    xpReward: 10_000,
  }),
];

const BY_CODE = new Map(ACHIEVEMENT_CATALOGUE.map((entry) => [entry.code, entry]));

/** The catalogue entry for a code (undefined for codes staff added outside the code). */
export function achievementDefinition(code: string): AchievementDefinition | undefined {
  return BY_CODE.get(code);
}

/** Progress target shown for counted achievements; null for one-shot ones. */
export function achievementTarget(rule: AchievementRule): number | null {
  switch (rule.kind) {
    case "tests":
    case "races":
    case "wins":
    case "podiums":
      return rule.count;
    case "personalBests":
    case "challenges":
    case "lessons":
      return rule.count;
    case "streak":
      return rule.days;
    case "practiceMinutes":
      return rule.minutes * 60;
    case "rating":
      return rule.min;
    case "level":
      return rule.level;
    case "collection":
      return rule.codes.length;
    default:
      return null;
  }
}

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
  /** A drill of repeated keys ("fff fjf"): far easier than text, so no speed or care awards. */
  repeatedKeys?: boolean;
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
    const measured = rule.kind === "wpm" || rule.kind === "accuracy" || rule.kind === "consistency";
    if (measured && facts.repeatedKeys) continue;
    switch (rule.kind) {
      case "tests":
        updates.push({ code, add: 1 });
        break;
      case "personalBest":
        if (facts.isPersonalBest) updates.push({ code, unlock: true });
        break;
      case "personalBests":
        if (facts.isPersonalBest) updates.push({ code, add: 1 });
        break;
      case "practiceMinutes":
        if (seconds >= 1) updates.push({ code, add: Math.round(seconds) });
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
