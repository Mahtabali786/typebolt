import { describe, expect, it } from "vitest";

import {
  ACHIEVEMENT_CATALOGUE,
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
    expect(race(1, 2, 2)).toEqual(["FIRST_RACE", "FIRST_WIN", "WINS_10"]);
    expect(race(1, 1, 2)).toEqual(["FIRST_RACE"]); // the only finisher didn't beat anyone
    expect(race(3, 3, 3)).toEqual(["FIRST_RACE", "PODIUM_5"]);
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
