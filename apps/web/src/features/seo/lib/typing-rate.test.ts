import { describe, expect, it } from "vitest";

import { typingRate } from "./typing-rate";

describe("typingRate", () => {
  it("works out the page's own example", () => {
    expect(typingRate(1200, "characters", 4, 0)).toEqual({ wpm: 60, cpm: 300, kph: 18_000 });
  });

  it("counts a word as five characters, and adds the seconds", () => {
    expect(typingRate(60, "words", 1, 30)?.wpm).toBeCloseTo(40);
  });

  it("gives nothing for an empty, negative or timeless entry", () => {
    expect(typingRate(0, "words", 1, 0)).toBeNull();
    expect(typingRate(100, "words", 0, 0)).toBeNull();
    expect(typingRate(-5, "words", 1, 0)).toBeNull();
    expect(typingRate(Number.NaN, "words", 1, 0)).toBeNull();
  });
});
