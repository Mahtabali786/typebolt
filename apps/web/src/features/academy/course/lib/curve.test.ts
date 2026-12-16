import { describe, expect, it } from "vitest";

import { curvePath, curveSegments, lengthAtY } from "./curve";

const points = [
  { x: 10, y: 0 },
  { x: 50, y: 100 },
  { x: 20, y: 300 },
];

describe("the learning path curve", () => {
  it("leaves and enters each point vertically", () => {
    expect(curveSegments(points)).toEqual([
      "M10 0C10 55 50 45 50 100",
      "M50 100C50 210 20 190 20 300",
    ]);
  });

  it("joins the segments into one path", () => {
    expect(curvePath(points)).toBe("M10 0C10 55 50 45 50 100C50 210 20 190 20 300");
    expect(curvePath([{ x: 0, y: 0 }])).toBe("");
  });

  it("finds how far along the curve a height is", () => {
    const lengths = [120, 250];
    expect(lengthAtY(points, lengths, -20)).toBe(0);
    expect(lengthAtY(points, lengths, 50)).toBe(60);
    expect(lengthAtY(points, lengths, 100)).toBe(120);
    expect(lengthAtY(points, lengths, 200)).toBe(245);
    expect(lengthAtY(points, lengths, 900)).toBe(370);
  });
});
