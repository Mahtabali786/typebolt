import { describe, expect, it } from "vitest";

import { impactSlices } from "./impact-slices";

const key = (name: string, wrongWpm: number, slowWpm: number) => ({
  key: name,
  wrong: 1,
  slow: 1,
  wrongWpm,
  slowWpm,
  totalWpm: wrongWpm + slowWpm,
});

describe("impactSlices", () => {
  it("goes round the whole circle once: wrong keys, slow keys, then the rest", () => {
    const slices = impactSlices([key("e", 3, 2), key("o", 0, 4), key("t", 1, 0)], 2);
    expect(slices.map((slice) => slice.id)).toEqual(["e-wrong", "o-slow", "e-slow", "other"]);
    const starts = [0, 0.3, 0.7, 0.9];
    slices.forEach((slice, index) => {
      expect(slice.from).toBeCloseTo(starts[index] ?? NaN, 10);
    });
    expect(slices.at(-1)?.to).toBeCloseTo(1, 10);
  });

  it("puts slivers with the rest, and draws nothing without a loss", () => {
    const slices = impactSlices([key("e", 10, 0.05)], 5);
    expect(slices.map((slice) => slice.id)).toEqual(["e-wrong", "other"]);
    expect(impactSlices([], 5)).toEqual([]);
  });
});
