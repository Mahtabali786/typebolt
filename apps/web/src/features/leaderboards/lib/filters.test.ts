import { describe, expect, it } from "vitest";

import { defaultFilters, toQuery, withMode, type SpeedFilters } from "./filters";

describe("leaderboard filters", () => {
  it("keeps a length only when the new mode offers it", () => {
    const speed = defaultFilters("speed") as SpeedFilters;
    expect(withMode(speed, "words").length).toBe(25);
    expect(withMode({ ...speed, length: 15 }, "words").length).toBe(25);
    expect(withMode(withMode(speed, "words"), "time").length).toBe(60);
  });

  it("sends everything but the board name as the query", () => {
    expect(toQuery(defaultFilters("races", "friends"))).toEqual({
      scope: "friends",
      period: "month",
      type: "all",
      language: "en",
    });
    expect(toQuery(defaultFilters("rating"))).toEqual({ scope: "global" });
  });
});

describe("player helpers", () => {
  it("draws flags, titles and milestones", async () => {
    const { flagOf, nextMilestone, titleOf, topShare } = await import("./player");
    expect(flagOf("pk")).toBe("🇵🇰");
    expect(flagOf(null)).toBe("");
    expect(titleOf(1).name).toBe("Beginner");
    expect(titleOf(30).name).toBe("Grandmaster");
    expect(topShare(24, 1300)).toBe("1.8%");
    expect(nextMilestone(24)).toEqual({ target: 20, places: 4 });
    expect(nextMilestone(1)).toBeNull();
  });
});
