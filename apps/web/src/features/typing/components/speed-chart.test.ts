import { describe, expect, it } from "vitest";

import { niceScale, separateLabels } from "./speed-chart";

describe("niceScale", () => {
  it("rounds the top up to a whole step so every value sits under the top gridline", () => {
    const scale = niceScale([0, 14, 216]);
    expect(scale.high).toBeGreaterThanOrEqual(216);
    expect(scale.high % scale.step).toBe(0);
    expect([1, 2, 5, 10].some((factor) => Number.isInteger(scale.step / factor))).toBe(true);
  });

  it("starts below the data without going negative", () => {
    const scale = niceScale([96, 140]);
    expect(scale.low).toBeLessThanOrEqual(96);
    expect(scale.low).toBeGreaterThanOrEqual(0);
  });
});

describe("separateLabels", () => {
  it("leaves distant labels alone and spreads close ones apart, keeping order", () => {
    expect(separateLabels(10, 100)).toEqual([10, 100]);
    const [a, b] = separateLabels(50, 54);
    expect(b - a).toBe(14);
    const [c, d] = separateLabels(60, 55);
    expect(c - d).toBe(14);
  });
});
