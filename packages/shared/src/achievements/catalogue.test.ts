import { describe, expect, it } from "vitest";

import {
  ACHIEVEMENT_CATALOGUE,
  achievementTarget,
  RARITIES,
  TROPHY_TIERS,
  ULTIMATE_REQUIREMENTS,
  currentStreak,
  progressFromRace,
  progressFromTest,
  type TestFacts,
} from "./catalogue.js";

const facts = (patch: Partial<TestFacts> = {}): TestFacts => ({
  wpm: 40,
  accuracy: 90,
  consistency: 60,
  durationMs: 30_000,
  correctChars: 120,
  isPersonalBest: false,
  streakDays: 1,
  ...patch,
});

const codes = (updates: { code: string }[]) => updates.map((update) => update.code);

describe("achievement rules", () => {
  it("has unique codes", () => {
    const all = ACHIEVEMENT_CATALOGUE.map((entry) => entry.code);
    expect(new Set(all).size).toBe(all.length);
  });

  it("unlocks speed milestones only for long enough tests", () => {
    expect(codes(progressFromTest(facts({ wpm: 101 })))).toEqual(
      expect.arrayContaining(["WPM_50", "WPM_75", "CENTURY"]),
    );
    expect(codes(progressFromTest(facts({ wpm: 101, durationMs: 10_000 })))).not.toContain(
      "WPM_50",
    );
  });

  it("needs enough characters for accuracy and time for consistency", () => {
    const precise = codes(progressFromTest(facts({ accuracy: 100, correctChars: 150 })));
    expect(precise).toEqual(expect.arrayContaining(["ACCURACY_95", "ACCURACY_98", "CLEAN_SHEET"]));
    expect(codes(progressFromTest(facts({ accuracy: 100, correctChars: 20 })))).not.toContain(
      "ACCURACY_95",
    );
    expect(codes(progressFromTest(facts({ consistency: 91, durationMs: 60_000 })))).toEqual(
      expect.arrayContaining(["STEADY", "METRONOME"]),
    );
  });

  it("gives no speed or accuracy awards for a drill of repeated keys", () => {
    const drill = facts({ wpm: 210, accuracy: 100, consistency: 95, correctChars: 400 });
    const earned = codes(progressFromTest({ ...drill, repeatedKeys: true }));
    for (const code of ["WPM_50", "CENTURY", "ACCURACY_95", "STEADY"])
      expect(earned).not.toContain(code);
    expect(earned).toContain("FIRST_TEST"); // the work still counts
  });

  it("counts tests, raises streaks and marks personal bests", () => {
    const updates = progressFromTest(facts({ isPersonalBest: true, streakDays: 4 }));
    expect(updates).toEqual(
      expect.arrayContaining([
        { code: "FIRST_TEST", add: 1 },
        { code: "STREAK_7", set: 4 },
        { code: "PERSONAL_BEST", unlock: true },
      ]),
    );
  });

  it("counts wins and podiums only in real contests", () => {
    const race = (place: number | null, placedPlayers: number, participants: number) =>
      codes(progressFromRace({ finished: true, place, placedPlayers, participants }));
    expect(race(1, 2, 2)).toEqual(["FIRST_RACE", "RACES_50", "FIRST_WIN", "WINS_10", "WINS_50"]);
    // The only finisher didn't beat anyone.
    expect(race(1, 1, 2)).toEqual(["FIRST_RACE", "RACES_50"]);
    expect(race(3, 3, 3)).toEqual(["FIRST_RACE", "RACES_50", "PODIUM_5", "PODIUM_50"]);
    expect(
      progressFromRace({ finished: false, place: null, placedPlayers: 2, participants: 2 }),
    ).toEqual([]);
  });

  it("computes streaks that survive until a whole day is missed", () => {
    const days = ["2026-12-05", "2026-12-06", "2026-12-07"];
    expect(currentStreak(days, "2026-12-07")).toBe(3);
    expect(currentStreak(days, "2026-12-08")).toBe(3);
    expect(currentStreak(days, "2026-12-09")).toBe(0);
    expect(currentStreak(["2026-02-28", "2026-03-01"], "2026-03-01")).toBe(2);
  });
});

describe("the reward catalogue", () => {
  it("gives every reward distinct artwork", () => {
    const looks = ACHIEVEMENT_CATALOGUE.map((entry) =>
      [entry.kind, entry.tier ?? entry.rarity, entry.glyph, entry.mark ?? "", entry.group].join(
        "|",
      ),
    );
    expect(new Set(looks).size).toBe(looks.length);
  });

  it("has every rarity, every trophy metal and a single mythic crown", () => {
    for (const rarity of RARITIES) {
      expect(ACHIEVEMENT_CATALOGUE.some((entry) => entry.rarity === rarity)).toBe(true);
    }
    for (const tier of TROPHY_TIERS) {
      expect(
        ACHIEVEMENT_CATALOGUE.some((entry) => entry.kind === "trophy" && entry.tier === tier),
      ).toBe(true);
    }
    expect(
      ACHIEVEMENT_CATALOGUE.filter((entry) => entry.kind === "crown").map((e) => e.code),
    ).toEqual(["KEYMASTER"]);
  });

  it("builds the ultimate reward from real achievements", () => {
    const codes = new Set(ACHIEVEMENT_CATALOGUE.map((entry) => entry.code));
    for (const code of ULTIMATE_REQUIREMENTS) expect(codes.has(code)).toBe(true);
    expect(achievementTarget({ kind: "collection", codes: ULTIMATE_REQUIREMENTS })).toBe(
      ULTIMATE_REQUIREMENTS.length,
    );
  });

  it("puts something within a beginner's reach in every early group", () => {
    for (const group of [
      "speed",
      "accuracy",
      "daily",
      "milestones",
      "records",
      "competition",
      "academy",
    ]) {
      expect(
        ACHIEVEMENT_CATALOGUE.some((entry) => entry.group === group && entry.rarity === "common"),
      ).toBe(true);
    }
  });

  it("counts practice time in seconds and personal bests one by one", () => {
    const updates = progressFromTest(facts({ durationMs: 61_400, isPersonalBest: true }));
    expect(updates).toContainEqual({ code: "TIME_1H", add: 61 });
    expect(updates).toContainEqual({ code: "RECORDS_10", add: 1 });
    expect(achievementTarget({ kind: "practiceMinutes", minutes: 60 })).toBe(3600);
  });
});
