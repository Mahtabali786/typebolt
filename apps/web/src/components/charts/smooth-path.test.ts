import { describe, expect, it } from "vitest";

import { smoothArea, smoothPath, type ChartPoint } from "./smooth-path";

/** Samples each cubic segment of a path built by smoothPath. */
function sampleSegments(
  path: string,
): { from: ChartPoint; to: ChartPoint; samples: ChartPoint[] }[] {
  const numbers = (text: string) => text.split(/[ ,]/).map(Number);
  const [start, ...curves] = path.split("C");
  const [mx, my] = numbers(start?.slice(1) ?? "");
  let from = { x: mx ?? 0, y: my ?? 0 };
  return curves.map((curve) => {
    const [x1 = 0, y1 = 0, x2 = 0, y2 = 0, x = 0, y = 0] = numbers(curve);
    const samples: ChartPoint[] = [];
    for (let t = 0; t <= 1; t += 0.05) {
      const u = 1 - t;
      samples.push({
        x: u * u * u * from.x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x,
        y: u * u * u * from.y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y,
      });
    }
    const segment = { from, to: { x, y }, samples };
    from = { x, y };
    return segment;
  });
}

describe("smoothPath", () => {
  it("handles empty, single and two-point series", () => {
    expect(smoothPath([])).toBe("");
    expect(smoothPath([{ x: 1, y: 2 }])).toBe("M1,2");
    expect(
      smoothPath([
        { x: 0, y: 0 },
        { x: 10, y: 5 },
      ]),
    ).toBe("M0,0L10,5");
  });

  it("passes through every data point", () => {
    const points = [
      { x: 0, y: 40 },
      { x: 10, y: 12 },
      { x: 20, y: 30 },
      { x: 30, y: 30 },
      { x: 40, y: 5 },
    ];
    const segments = sampleSegments(smoothPath(points));
    expect(segments).toHaveLength(points.length - 1);
    segments.forEach((segment, index) => {
      expect(segment.from).toEqual(points[index]);
      expect(segment.to).toEqual(points[index + 1]);
    });
  });

  it("never overshoots between two points (no invented peaks or dips)", () => {
    const points = [0, 80, 82, 20, 20, 95, 60, 61, 10].map((y, index) => ({ x: index * 12, y }));
    for (const segment of sampleSegments(smoothPath(points))) {
      const low = Math.min(segment.from.y, segment.to.y) - 0.01;
      const high = Math.max(segment.from.y, segment.to.y) + 0.01;
      for (const sample of segment.samples) {
        expect(sample.y).toBeGreaterThanOrEqual(low);
        expect(sample.y).toBeLessThanOrEqual(high);
      }
    }
  });

  it("closes an area down to the baseline", () => {
    const area = smoothArea(
      [
        { x: 0, y: 5 },
        { x: 10, y: 8 },
        { x: 20, y: 2 },
      ],
      50,
    );
    expect(area.endsWith("L20,50L0,50Z")).toBe(true);
  });
});
