import { describe, expect, it } from "vitest";

import { challengeStatus, criteriaText, timeLeft } from "./format";

describe("challenge formatting", () => {
  it("describes the criteria", () => {
    expect(criteriaText({ minWpm: 40, minAccuracy: 95 })).toBe("40 wpm · 95% accuracy");
    expect(criteriaText({ minWpm: 0, minAccuracy: 98 })).toBe("98% accuracy");
  });

  it("counts down to the close", () => {
    const now = new Date("2026-12-07T10:00:00Z");
    expect(timeLeft("2026-12-07T10:12:00Z", now)).toBe("12 min left");
    expect(timeLeft("2026-12-08T00:00:00Z", now)).toBe("14 h left");
    expect(timeLeft("2026-12-14T00:00:00Z", now)).toBe("6 days left");
    expect(timeLeft("2026-12-07T09:00:00Z", now)).toBe("Closed");
  });

  it("summarises the player's record", () => {
    expect(challengeStatus(null)).toBe("signed-out");
    expect(challengeStatus({ attempted: false, passed: false })).toBe("new");
    expect(challengeStatus({ attempted: true, passed: false })).toBe("attempted");
    expect(challengeStatus({ attempted: true, passed: true })).toBe("passed");
  });
});
