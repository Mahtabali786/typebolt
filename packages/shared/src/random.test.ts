import { describe, expect, it } from "vitest";

import { createSeededRandom, pickSeeded } from "./random.js";

describe("createSeededRandom", () => {
  it("is deterministic for the same seed", () => {
    const a = createSeededRandom(42);
    const b = createSeededRandom(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it("returns values in [0, 1)", () => {
    const random = createSeededRandom(7);
    for (let i = 0; i < 1000; i++) {
      const value = random();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});

describe("pickSeeded", () => {
  const words = ["alpha", "beta", "gamma", "delta"] as const;

  it("returns the requested number of items", () => {
    expect(pickSeeded(words, 25, 1)).toHaveLength(25);
  });

  it("never repeats an item immediately", () => {
    const picked = pickSeeded(words, 200, 3);
    picked.slice(1).forEach((word, i) => {
      expect(word).not.toBe(picked[i]);
    });
  });

  it("throws on an empty list", () => {
    expect(() => pickSeeded([], 1, 1)).toThrow(RangeError);
  });
});
