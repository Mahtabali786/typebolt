import { describe, expect, it } from "vitest";

import {
  accuracy,
  charactersPerMinute,
  consistency,
  countsForRecords,
  mean,
  netWpm,
  rawWpm,
  standardDeviation,
  WORD_LENGTH,
} from "./formulas.js";

describe("speed formulas", () => {
  it("uses five characters per word", () => {
    expect(WORD_LENGTH).toBe(5);
  });

  it("net WPM = (correct / 5) / minutes", () => {
    expect(netWpm(500, 60_000)).toBe(100);
    expect(netWpm(250, 30_000)).toBe(100);
    expect(netWpm(60, 15_000)).toBeCloseTo(48, 10);
  });

  it("raw WPM = (keystrokes / 5) / minutes", () => {
    expect(rawWpm(550, 60_000)).toBe(110);
  });

  it("CPM = characters / minutes", () => {
    expect(charactersPerMinute(300, 30_000)).toBe(600);
  });

  it("returns 0 for a zero or negative duration instead of Infinity", () => {
    expect(netWpm(10, 0)).toBe(0);
    expect(rawWpm(10, -5)).toBe(0);
  });
});

describe("accuracy", () => {
  it("is correct keystrokes over all keystrokes, in percent", () => {
    expect(accuracy(97, 100)).toBe(97);
    expect(accuracy(1, 3)).toBeCloseTo(33.333_333, 5);
    expect(accuracy(0, 0)).toBe(0);
  });
});

describe("statistics", () => {
  it("computes mean and population standard deviation", () => {
    expect(mean([2, 4, 4, 4, 5, 5, 7, 9])).toBe(5);
    expect(standardDeviation([2, 4, 4, 4, 5, 5, 7, 9])).toBe(2);
    expect(mean([])).toBe(0);
    expect(standardDeviation([])).toBe(0);
  });
});

describe("consistency", () => {
  it("is 100 for perfectly even speed", () => {
    expect(consistency([80, 80, 80, 80])).toBe(100);
    expect(consistency([72])).toBe(100);
  });

  it("matches 100·(1 − tanh(c + c³/3 + c⁵/5)) for c = σ/μ", () => {
    // samples 90 and 110: μ = 100, σ = 10, c = 0.1
    const c = 0.1;
    const expected = 100 * (1 - Math.tanh(c + c ** 3 / 3 + c ** 5 / 5));
    expect(consistency([90, 110])).toBeCloseTo(expected, 12);
  });

  it("approximates 100·(1 − c) for small variation (the series is atanh's Taylor expansion)", () => {
    // tanh(atanh(c)) = c, so the score is ≈ 100·(1 − c) while c is small.
    expect(consistency([90, 110])).toBeCloseTo(90, 4); // c = 0.1
    expect(consistency([98, 102])).toBeCloseTo(98, 6); // c = 0.02
  });

  it("decreases as variation grows and stays within 0..100", () => {
    const steady = consistency([95, 100, 105]);
    const uneven = consistency([40, 100, 160]);
    const chaotic = consistency([0, 0, 300]);
    expect(steady).toBeGreaterThan(uneven);
    expect(uneven).toBeGreaterThan(chaotic);
    expect(chaotic).toBeGreaterThanOrEqual(0);
  });

  it("is 0 without samples or with zero mean", () => {
    expect(consistency([])).toBe(0);
    expect(consistency([0, 0])).toBe(0);
  });
});

describe("countsForRecords", () => {
  it("counts a real run and refuses a junk one", () => {
    expect(countsForRecords({ wpm: 42, accuracy: 96 })).toBe(true);
    expect(countsForRecords({ wpm: 1, accuracy: 50 })).toBe(true);
    expect(countsForRecords({ wpm: 0, accuracy: 100 })).toBe(false);
    expect(countsForRecords({ wpm: 0.9, accuracy: 90 })).toBe(false);
    expect(countsForRecords({ wpm: 60, accuracy: 49.9 })).toBe(false);
  });
});
