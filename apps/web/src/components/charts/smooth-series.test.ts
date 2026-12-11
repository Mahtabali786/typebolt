import { describe, expect, it } from "vitest";

import { smoothedAt, smoothSeries } from "./smooth-series";

describe("smoothed series", () => {
  it("evens out second-to-second swings and keeps the level", () => {
    // Raw speed bouncing between 20 and 100 around a level of 60.
    const points = Array.from({ length: 30 }, (_, index) => ({
      x: index + 1,
      y: index % 2 === 0 ? 20 : 100,
    }));
    const smooth = smoothSeries(points, 1.6);
    const middle = smooth.filter((point) => point.x > 5 && point.x < 25).map((point) => point.y);
    expect(Math.max(...middle) - Math.min(...middle)).toBeLessThan(10);
    expect(smoothedAt(points, 1.6, 15)).toBeGreaterThan(50);
    expect(smoothedAt(points, 1.6, 15)).toBeLessThan(70);
  });

  it("draws many more points than samples, from the first to the last", () => {
    const points = [
      { x: 1, y: 10 },
      { x: 2, y: 30 },
      { x: 3, y: 20 },
    ];
    const smooth = smoothSeries(points, 1, 4);
    expect(smooth).toHaveLength(9);
    expect(smooth[0]?.x).toBe(1);
    expect(smooth.at(-1)?.x).toBe(3);
  });
});
