import { z } from "zod";

import type { Rarity, RewardGlyph } from "./catalogue.js";

/**
 * Levels, ranks, XP and collectibles (docs/RANKINGS.md §3). XP is a stored running total;
 * the level, rank and unlocked collectibles are derived from it and from the unlocked
 * achievements, never stored.
 */

// --- Ranks and levels ---------------------------------------------------------------------

export const RANKS = [
  { id: "beginner", name: "Beginner" },
  { id: "intermediate", name: "Intermediate" },
  { id: "advanced", name: "Advanced" },
  { id: "expert", name: "Expert" },
  { id: "master", name: "Master" },
  { id: "grandmaster", name: "Grandmaster" },
] as const;
export type RankId = (typeof RANKS)[number]["id"];

/** Levels within each rank (I–V). */
export const LEVELS_PER_RANK = 5;
export const MAX_LEVEL = RANKS.length * LEVELS_PER_RANK;

/** XP needed to go from `level` to the next one: a gentle curve, about 17% more each time. */
export function xpToAdvance(level: number): number {
  return Math.round((100 * 1.17 ** (level - 1)) / 5) * 5;
}

/** Total XP at which each level starts (index 0 is level 1, at 0 XP). */
export const LEVEL_THRESHOLDS: readonly number[] = Array.from({ length: MAX_LEVEL }, (_, index) =>
  Array.from({ length: index }, (__, below) => xpToAdvance(below + 1)).reduce((a, b) => a + b, 0),
);

const ROMAN = ["I", "II", "III", "IV", "V"] as const;

export interface LevelInfo {
  /** 1 to MAX_LEVEL. */
  level: number;
  rank: RankId;
  rankName: string;
  /** I–V within the rank. */
  division: string;
  /** "Advanced III". */
  label: string;
  xp: number;
  /** XP earned since this level started. */
  intoLevel: number;
  /** XP this level takes (null at the top level). */
  levelSpan: number | null;
  /** XP still needed for the next level (null at the top). */
  toNext: number | null;
  /** 0–1 along this level. */
  progress: number;
}

export function rankOfLevel(level: number): (typeof RANKS)[number] {
  const index = Math.min(RANKS.length - 1, Math.floor((level - 1) / LEVELS_PER_RANK));
  return RANKS[index] ?? RANKS[0];
}

/** The first level of a rank. */
export function rankStartLevel(rank: RankId): number {
  return RANKS.findIndex((entry) => entry.id === rank) * LEVELS_PER_RANK + 1;
}

export function levelInfo(xp: number): LevelInfo {
  const total = Math.max(0, Math.floor(xp));
  let level = 1;
  while (level < MAX_LEVEL && total >= (LEVEL_THRESHOLDS[level] ?? Infinity)) level++;
  const start = LEVEL_THRESHOLDS[level - 1] ?? 0;
  const next = level < MAX_LEVEL ? (LEVEL_THRESHOLDS[level] ?? null) : null;
  const rank = rankOfLevel(level);
  const division = ROMAN[(level - 1) % LEVELS_PER_RANK] ?? "I";
  const span = next === null ? null : next - start;
  return {
    level,
    rank: rank.id,
    rankName: rank.name,
    division,
    label: `${rank.name} ${division}`,
    xp: total,
    intoLevel: total - start,
    levelSpan: span,
    toNext: next === null ? null : next - total,
    progress: span === null ? 1 : (total - start) / span,
  };
}

// --- XP from activity ---------------------------------------------------------------------

export interface TestXpFacts {
  durationMs: number;
  accuracy: number;
  isPersonalBest: boolean;
  /** Current daily streak including today. */
  streakDays: number;
}

/**
 * XP for one verified test: about 10 a minute of typing (capped at five minutes), more for
 * clean typing, a little more on a streak, and a bonus for a new record. Short tests still
 * earn something; careless ones earn less.
 */
export function testXp(facts: TestXpFacts): number {
  const minutes = Math.min(5, facts.durationMs / 60_000);
  const care =
    facts.accuracy >= 98 ? 1.5 : facts.accuracy >= 95 ? 1.25 : facts.accuracy >= 90 ? 1 : 0.5;
  const streak = 1 + Math.min(0.3, Math.max(0, facts.streakDays - 1) * 0.02);
  const base = Math.max(2, Math.round(minutes * 10 * care * streak));
  return base + (facts.isPersonalBest ? 10 : 0);
}

/** XP for finishing a verified race: more for a podium, most for a win. */
export function raceXp(facts: { won: boolean; podium: boolean }): number {
  return 8 + (facts.podium ? 5 : 0) + (facts.won ? 12 : 0);
}

// --- Collectibles -------------------------------------------------------------------------

export const COSMETIC_SLOTS = ["title", "frame", "avatar", "banner"] as const;
export type CosmeticSlot = (typeof COSMETIC_SLOTS)[number];

export type CosmeticUnlock = { level: number } | { achievement: string };

export interface Cosmetic {
  id: string;
  slot: CosmeticSlot;
  name: string;
  rarity: Rarity;
  unlock: CosmeticUnlock;
  /** Avatars: the symbol drawn. */
  glyph?: RewardGlyph;
}

const item = (
  slot: CosmeticSlot,
  id: string,
  name: string,
  rarity: Rarity,
  unlock: CosmeticUnlock,
  glyph?: RewardGlyph,
): Cosmetic => ({ id, slot, name, rarity, unlock, ...(glyph ? { glyph } : {}) });

export const COSMETICS: readonly Cosmetic[] = [
  // Titles shown under the name.
  item("title", "rookie", "Rookie", "common", { level: 1 }),
  item("title", "apprentice", "Apprentice", "uncommon", { level: 6 }),
  item("title", "swift", "Swift", "rare", { achievement: "WPM_75" }),
  item("title", "sharpshooter", "Sharpshooter", "rare", { achievement: "CLEAN_SHEET" }),
  item("title", "metronome", "Human metronome", "rare", { achievement: "METRONOME" }),
  item("title", "devoted", "The Devoted", "epic", { achievement: "STREAK_30" }),
  item("title", "centurion", "Centurion", "epic", { achievement: "CENTURY" }),
  item("title", "daily-devotee", "Daily devotee", "rare", { achievement: "DAILY_10" }),
  item("title", "scholar", "Scholar", "epic", { achievement: "LESSONS_40" }),
  item("title", "champion", "Champion", "epic", { achievement: "WINS_50" }),
  item("title", "grandmaster", "Grandmaster", "legendary", { level: 26 }),
  item("title", "lightspeed", "Lightspeed", "mythic", { achievement: "WPM_200" }),
  item("title", "keymaster", "The Keymaster", "mythic", { achievement: "KEYMASTER" }),

  // Avatar frames: one per rank, plus a few earned ones.
  item("frame", "plain", "Plain", "common", { level: 1 }),
  item("frame", "bronze", "Bronze ring", "uncommon", { level: 6 }),
  item("frame", "silver", "Silver ring", "rare", { level: 11 }),
  item("frame", "gold", "Gold ring", "epic", { level: 16 }),
  item("frame", "platinum", "Platinum halo", "legendary", { level: 21 }),
  item("frame", "prism", "Prismatic halo", "mythic", { level: 26 }),
  item("frame", "ember", "Ember ring", "legendary", { achievement: "STREAK_100" }),
  item("frame", "aurora", "Aurora ring", "legendary", { achievement: "WEEKLY_25" }),
  item("frame", "crown", "Keymaster's crown", "mythic", { achievement: "KEYMASTER" }),

  // Emblem avatars, used in place of a photo.
  item("avatar", "keycap", "Keycap", "common", { level: 1 }, "keys"),
  item("avatar", "spark", "Spark", "common", { achievement: "FIRST_TEST" }, "spark"),
  item("avatar", "bolt", "Bolt", "uncommon", { achievement: "WPM_50" }, "bolt"),
  item("avatar", "target", "Bullseye", "uncommon", { achievement: "ACCURACY_98" }, "target"),
  item("avatar", "flame", "Flame", "uncommon", { achievement: "STREAK_7" }, "flame"),
  item("avatar", "flag", "Chequered flag", "uncommon", { achievement: "FIRST_WIN" }, "flag"),
  item("avatar", "book", "Scholar", "uncommon", { achievement: "LESSONS_10" }, "book"),
  item("avatar", "wave", "Rhythm", "rare", { achievement: "METRONOME" }, "wave"),
  item("avatar", "gem", "Gem", "legendary", { achievement: "CLUB_150" }, "gem"),
  item("avatar", "crown", "Crown", "legendary", { level: 21 }, "crown"),

  // Profile banners: the profile header's backdrop.
  item("banner", "dawn", "Dawn", "common", { level: 1 }),
  item("banner", "circuit", "Circuit", "uncommon", { achievement: "TESTS_100" }),
  item("banner", "tide", "Tide", "rare", { level: 11 }),
  item("banner", "ember", "Ember", "epic", { achievement: "STREAK_30" }),
  item("banner", "nebula", "Nebula", "epic", { level: 16 }),
  item("banner", "aurora", "Aurora", "legendary", { achievement: "DAILY_50" }),
  item("banner", "gilded", "Gilded", "mythic", { achievement: "KEYMASTER" }),
];

export function cosmeticById(slot: CosmeticSlot, id: string): Cosmetic | undefined {
  return COSMETICS.find((entry) => entry.slot === slot && entry.id === id);
}

export function isCosmeticUnlocked(
  cosmetic: Cosmetic,
  level: number,
  unlocked: ReadonlySet<string>,
): boolean {
  return "level" in cosmetic.unlock
    ? level >= cosmetic.unlock.level
    : unlocked.has(cosmetic.unlock.achievement);
}

// --- The showcase -------------------------------------------------------------------------

/** Achievements shown on the profile. */
export const MAX_FEATURED = 6;

export const showcaseSchema = z.strictObject({
  title: z.string().max(40).nullable().default(null),
  frame: z.string().max(40).nullable().default(null),
  avatar: z.string().max(40).nullable().default(null),
  banner: z.string().max(40).nullable().default(null),
  featured: z.array(z.string().max(40)).max(MAX_FEATURED).default([]),
});
export type Showcase = z.infer<typeof showcaseSchema>;

export const EMPTY_SHOWCASE: Showcase = {
  title: null,
  frame: null,
  avatar: null,
  banner: null,
  featured: [],
};

/**
 * Keeps only what the player has unlocked (a stored choice can lapse when staff retire an
 * achievement). Unknown or locked picks become null; featured keeps unlocked codes, once.
 */
export function sanitizeShowcase(
  showcase: Showcase,
  level: number,
  unlocked: ReadonlySet<string>,
): Showcase {
  const pick = (slot: CosmeticSlot) => {
    const id = showcase[slot];
    const cosmetic = id ? cosmeticById(slot, id) : undefined;
    return cosmetic && isCosmeticUnlocked(cosmetic, level, unlocked) ? cosmetic.id : null;
  };
  return {
    title: pick("title"),
    frame: pick("frame"),
    avatar: pick("avatar"),
    banner: pick("banner"),
    featured: [...new Set(showcase.featured)].filter((code) => unlocked.has(code)),
  };
}

/** A stored showcase (JSON column), tolerating anything malformed. */
export function parseShowcase(value: unknown): Showcase {
  const parsed = showcaseSchema.safeParse(value ?? {});
  return parsed.success ? parsed.data : EMPTY_SHOWCASE;
}
