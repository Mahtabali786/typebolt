import { ACHIEVEMENT_CATALOGUE, type UserAchievementDto } from "@typinglab/shared";
import { describe, expect, it } from "vitest";

import { nextReward, remaining, rewardItems, share } from "./rewards";

const dto = (code: string, patch: Partial<UserAchievementDto> = {}): UserAchievementDto => {
  const def = ACHIEVEMENT_CATALOGUE.find((entry) => entry.code === code);
  if (!def) throw new Error(code);
  return {
    code,
    name: def.name,
    description: def.description,
    category: def.category,
    target: null,
    xpReward: def.xpReward,
    progress: 0,
    unlockedAt: null,
    ...patch,
  };
};

describe("gallery rewards", () => {
  it("previews the whole catalogue for guests, secrets as silhouettes", () => {
    const items = rewardItems(null);
    expect(items).toHaveLength(ACHIEVEMENT_CATALOGUE.length);
    expect(items.find((item) => item.def.code === "CLUB_150")?.hidden).toBe(true);
    expect(items.find((item) => item.def.code === "TESTS_100")?.target).toBe(100);
  });

  it("keeps staff names, shows unearned secrets hidden and adds unknown codes", () => {
    const items = rewardItems([
      dto("WPM_50", { name: "Half century", unlockedAt: "2026-12-01T00:00:00.000Z" }),
      dto("TESTS_100", { target: 100, progress: 40 }),
      { ...dto("WPM_50"), code: "STAFF_SPECIAL", name: "Staff pick" },
    ]);
    expect(items.find((item) => item.def.code === "WPM_50")?.def.name).toBe("Half century");
    expect(items.find((item) => item.def.code === "WPM_200")?.hidden).toBe(true);
    expect(items.at(-1)?.def.name).toBe("Staff pick");
    expect(items.some((item) => item.def.code === "CENTURY")).toBe(false); // retired here
  });

  it("says what's left and picks the closest reward next", () => {
    const items = rewardItems([
      dto("TESTS_100", { target: 100, progress: 77 }),
      dto("STREAK_7", { target: 7, progress: 2 }),
      dto("TIME_1H", { target: 3600, progress: 1500 }),
      dto("WPM_75"),
    ]);
    const byCode = (code: string) => {
      const item = items.find((entry) => entry.def.code === code);
      if (!item) throw new Error(code);
      return item;
    };
    expect(remaining(byCode("TESTS_100"))).toBe("23 more tests to go");
    expect(remaining(byCode("STREAK_7"))).toBe("5 more days in a row (streak: 2)");
    expect(remaining(byCode("TIME_1H"))).toBe("35 minutes more typing");
    expect(remaining(byCode("WPM_75"))).toBe("Reach 75 wpm in one test");
    expect(share(byCode("TESTS_100"))).toBeCloseTo(0.77);
    expect(nextReward(items)?.def.code).toBe("TESTS_100");
  });
});
