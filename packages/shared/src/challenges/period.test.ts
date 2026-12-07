import { describe, expect, it } from "vitest";

import {
  challengeEndsAt,
  currentPeriodStart,
  isChallengeActive,
  meetsChallengeCriteria,
  utcDay,
  weekStart,
} from "./period.js";

const at = (iso: string) => new Date(iso);

describe("challenge periods", () => {
  it("uses the UTC day, not the local one", () => {
    expect(utcDay(at("2026-12-07T23:59:59.999Z"))).toBe("2026-12-07");
    expect(utcDay(at("2026-12-08T00:00:00Z"))).toBe("2026-12-08");
  });

  it("starts weeks on Monday", () => {
    expect(weekStart(at("2026-12-07T00:00:00Z"))).toBe("2026-12-07"); // Monday
    expect(weekStart(at("2026-12-09T15:00:00Z"))).toBe("2026-12-07"); // Wednesday
    expect(weekStart(at("2026-12-13T23:59:59Z"))).toBe("2026-12-07"); // Sunday
    expect(weekStart(at("2026-12-14T00:00:00Z"))).toBe("2026-12-14"); // next Monday
    expect(weekStart(at("2027-01-01T12:00:00Z"))).toBe("2026-12-28"); // across a year
  });

  it("finds the running period's start date", () => {
    const now = at("2026-12-10T08:00:00Z");
    expect(currentPeriodStart("DAILY", now)).toBe("2026-12-10");
    expect(currentPeriodStart("WEEKLY", now)).toBe("2026-12-07");
  });

  it("closes a daily challenge after one day and a weekly one after seven", () => {
    expect(challengeEndsAt("DAILY", "2026-12-07").toISOString()).toBe("2026-12-08T00:00:00.000Z");
    expect(challengeEndsAt("WEEKLY", "2026-12-07").toISOString()).toBe("2026-12-14T00:00:00.000Z");
  });

  it("is active from its start (inclusive) to its end (exclusive)", () => {
    expect(isChallengeActive("DAILY", "2026-12-07", at("2026-12-06T23:59:59Z"))).toBe(false);
    expect(isChallengeActive("DAILY", "2026-12-07", at("2026-12-07T00:00:00Z"))).toBe(true);
    expect(isChallengeActive("DAILY", "2026-12-07", at("2026-12-07T23:59:59Z"))).toBe(true);
    expect(isChallengeActive("DAILY", "2026-12-07", at("2026-12-08T00:00:00Z"))).toBe(false);
    expect(isChallengeActive("WEEKLY", "2026-12-07", at("2026-12-13T23:59:59Z"))).toBe(true);
    expect(isChallengeActive("WEEKLY", "2026-12-07", at("2026-12-14T00:00:00Z"))).toBe(false);
  });

  it("judges both criteria", () => {
    const criteria = { minWpm: 40, minAccuracy: 95 };
    expect(meetsChallengeCriteria(criteria, { wpm: 40, accuracy: 95 })).toBe(true);
    expect(meetsChallengeCriteria(criteria, { wpm: 39.9, accuracy: 100 })).toBe(false);
    expect(meetsChallengeCriteria(criteria, { wpm: 120, accuracy: 94.9 })).toBe(false);
  });
});
