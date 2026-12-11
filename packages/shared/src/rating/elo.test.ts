import { describe, expect, it } from "vitest";

import {
  expectedScore,
  pairScore,
  rateRace,
  RATING,
  ratingTier,
  seasonQuarter,
  seasonStartRating,
  tierProgress,
} from "./elo.js";

const player = (key: string, rating: number, place: number | null, gamesPlayed = 20) => ({
  key,
  rating,
  place,
  gamesPlayed,
});

describe("multiplayer Elo", () => {
  it("is symmetric between equal players: the winner gains what the loser loses", () => {
    const [winner, loser] = rateRace([player("a", 1500, 1), player("b", 1500, 2)]);
    expect(winner?.delta).toBe(12);
    expect(loser?.delta).toBe(-12);
    expect(expectedScore(1500, 1500)).toBe(0.5);
  });

  it("rewards upsets more than expected wins", () => {
    const [upset] = rateRace([player("low", 1300, 1), player("high", 1700, 2)]);
    const [expected] = rateRace([player("high", 1700, 1), player("low", 1300, 2)]);
    expect(upset?.delta).toBeGreaterThan(expected?.delta ?? 0);
    expect(upset?.delta).toBeCloseTo(24 * (1 - expectedScore(1300, 1700)), 1);
  });

  it("treats equal places as a draw: the lower-rated player gains", () => {
    const [low, high] = rateRace([player("low", 1400, 1), player("high", 1600, 1)]);
    expect(low?.delta).toBeGreaterThan(0);
    expect(high?.delta).toBeLessThan(0);
    expect((low?.delta ?? 0) + (high?.delta ?? 0)).toBeCloseTo(0, 1);
  });

  it("orders win > draw > loss over the same opponents", () => {
    const outcome = (place: number) =>
      rateRace([player("me", 1500, place), player("them", 1550, 2)])[0]?.delta ?? 0;
    expect(outcome(1)).toBeGreaterThan(outcome(2));
    expect(outcome(2)).toBeGreaterThan(outcome(3));
  });

  it("scores unplaced players as losing to placed ones and ignores pairs of unplaced", () => {
    expect(pairScore(1, null)).toBe(1);
    expect(pairScore(null, 3)).toBe(0);
    expect(pairScore(null, null)).toBeNull();
    const changes = rateRace([
      player("a", 1500, 1),
      player("dnf", 1500, null),
      player("left", 1500, null),
    ]);
    expect(changes.map((change) => change.delta)).toEqual([12, -6, -6]);
  });

  it("counts a race as one game whatever its size, with a larger K while provisional", () => {
    const four = rateRace([1, 2, 3, 4].map((place) => player(`p${String(place)}`, 1500, place)));
    expect(four[0]?.delta).toBe(12);
    expect(four[3]?.delta).toBe(-12);
    const [newcomer] = rateRace([player("new", 1500, 1, 0), player("old", 1500, 2)]);
    expect(newcomer?.delta).toBe(20);
  });

  it("never drops below the floor and derives tiers from the rating", () => {
    const [bottom] = rateRace([player("a", 105, 2, 0), player("b", 2400, 1)]);
    expect(bottom?.after).toBeGreaterThanOrEqual(RATING.floor);
    expect(ratingTier(1500)).toBe("Gold");
    expect(ratingTier(2100)).toBe("Master");
    expect(ratingTier(500)).toBe("Bronze");
  });
});

describe("divisions", () => {
  it("knows the way to the next division, and the top one", () => {
    expect(tierProgress(1500)).toEqual({
      tier: "Gold",
      next: { name: "Platinum", min: 1600 },
      share: 0.5,
    });
    expect(tierProgress(100).tier).toBe("Bronze");
    expect(tierProgress(2300)).toEqual({ tier: "Master", next: null, share: 1 });
  });
});

describe("seasons", () => {
  it("starts a new season half way back to the start", () => {
    expect(seasonStartRating(undefined)).toBe(1500);
    expect(seasonStartRating(1900)).toBe(1700);
    expect(seasonStartRating(1100)).toBe(1300);
  });

  it("runs each season for a calendar quarter, in UTC", () => {
    const { startsAt, endsAt } = seasonQuarter(new Date("2026-12-11T15:00:00Z"));
    expect(startsAt.toISOString()).toBe("2026-10-01T00:00:00.000Z");
    expect(endsAt.toISOString()).toBe("2027-01-01T00:00:00.000Z");
  });
});
