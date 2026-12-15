import { describe, expect, it } from "vitest";

import { ACHIEVEMENT_CATALOGUE } from "./catalogue.js";
import {
  COSMETICS,
  LEVEL_THRESHOLDS,
  levelInfo,
  MAX_LEVEL,
  parseShowcase,
  raceXp,
  rankStartLevel,
  sanitizeShowcase,
  testXp,
} from "./progression.js";

describe("levels and ranks", () => {
  it("starts at Beginner I and climbs through six ranks of five levels", () => {
    expect(levelInfo(0)).toMatchObject({ level: 1, label: "Beginner I", intoLevel: 0 });
    expect(MAX_LEVEL).toBe(30);
    expect(levelInfo(LEVEL_THRESHOLDS[5] ?? 0)).toMatchObject({
      level: 6,
      label: "Intermediate I",
    });
    expect(levelInfo(LEVEL_THRESHOLDS[29] ?? 0)).toMatchObject({
      level: 30,
      label: "Grandmaster V",
      toNext: null,
      progress: 1,
    });
    expect(rankStartLevel("grandmaster")).toBe(26);
  });

  it("asks a little more for each level, and tracks the way to the next", () => {
    for (let level = 2; level < MAX_LEVEL; level++) {
      const span = (LEVEL_THRESHOLDS[level] ?? 0) - (LEVEL_THRESHOLDS[level - 1] ?? 0);
      const before = (LEVEL_THRESHOLDS[level - 1] ?? 0) - (LEVEL_THRESHOLDS[level - 2] ?? 0);
      expect(span).toBeGreaterThanOrEqual(before);
    }
    const info = levelInfo((LEVEL_THRESHOLDS[2] ?? 0) + 10);
    expect(info.level).toBe(3);
    expect(info.intoLevel).toBe(10);
    expect((info.toNext ?? 0) + info.intoLevel).toBe(info.levelSpan);
  });

  it("puts Grandmaster months of daily practice away, not years", () => {
    const grandmaster = LEVEL_THRESHOLDS[25] ?? 0;
    // Ten clean one-minute tests a day on a long streak.
    const daily =
      10 * testXp({ durationMs: 60_000, accuracy: 97, isPersonalBest: false, streakDays: 30 });
    expect(grandmaster / daily).toBeGreaterThan(90);
    expect(grandmaster / daily).toBeLessThan(365);
  });
});

describe("XP from activity", () => {
  const run = { durationMs: 60_000, accuracy: 96, isPersonalBest: false, streakDays: 1 };
  it("rewards time, care, streaks and records", () => {
    expect(testXp(run)).toBe(13);
    expect(testXp({ ...run, accuracy: 85 })).toBeLessThan(testXp(run));
    expect(testXp({ ...run, streakDays: 20 })).toBeGreaterThan(testXp(run));
    expect(testXp({ ...run, isPersonalBest: true })).toBe(testXp(run) + 10);
    expect(testXp({ ...run, durationMs: 5_000 })).toBe(2);
    expect(testXp({ ...run, durationMs: 3_600_000 })).toBe(testXp({ ...run, durationMs: 300_000 }));
  });

  it("pays a win more than a podium more than a finish", () => {
    const finish = raceXp({ won: false, podium: false });
    expect(raceXp({ won: false, podium: true })).toBeGreaterThan(finish);
    expect(raceXp({ won: true, podium: true })).toBeGreaterThan(
      raceXp({ won: false, podium: true }),
    );
  });
});

describe("collectibles and the showcase", () => {
  it("unlocks only through real levels and achievements", () => {
    const codes = new Set(ACHIEVEMENT_CATALOGUE.map((entry) => entry.code));
    for (const cosmetic of COSMETICS) {
      if ("achievement" in cosmetic.unlock)
        expect(codes.has(cosmetic.unlock.achievement)).toBe(true);
      else expect(cosmetic.unlock.level).toBeLessThanOrEqual(MAX_LEVEL);
    }
    const ids = COSMETICS.map((cosmetic) => `${cosmetic.slot}:${cosmetic.id}`);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("drops anything not unlocked", () => {
    const wanted = {
      title: "centurion",
      frame: "gold",
      avatar: "bolt",
      banner: "nope",
      featured: ["WPM_50", "WPM_50", "CENTURY"],
    };
    expect(sanitizeShowcase(wanted, 16, new Set(["WPM_50"]))).toEqual({
      title: null,
      frame: "gold",
      avatar: "bolt",
      banner: null,
      featured: ["WPM_50"],
    });
    expect(parseShowcase("garbage")).toEqual({
      title: null,
      frame: null,
      avatar: null,
      banner: null,
      featured: [],
    });
  });
});
