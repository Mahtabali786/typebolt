import { describe, expect, it } from "vitest";

import { clampCrop, cropSide, firstCrop, maxZoom } from "./photo-crop";

const TALL = { width: 900, height: 1600 };

describe("cropping a profile photo", () => {
  it("starts near the top of a tall photo and in the middle of a wide one", () => {
    const tall = firstCrop(TALL);
    expect(tall.x).toBe(450);
    expect(tall.y - cropSide(TALL, tall.zoom) / 2).toBeCloseTo(70);
    expect(firstCrop({ width: 1600, height: 900 })).toEqual({ zoom: 1, x: 800, y: 450 });
  });

  it("never leaves the photo", () => {
    expect(clampCrop(TALL, { zoom: 1, x: -50, y: 5000 })).toEqual({ zoom: 1, x: 450, y: 1150 });
    expect(clampCrop(TALL, { zoom: 2, x: 0, y: 0 })).toEqual({ zoom: 2, x: 225, y: 225 });
    expect(clampCrop(TALL, { zoom: 0.2, x: 450, y: 800 }).zoom).toBe(1);
  });

  it("doesn't zoom a small photo into a blur", () => {
    expect(maxZoom(TALL)).toBe(4);
    expect(maxZoom({ width: 192, height: 300 })).toBe(2);
    expect(maxZoom({ width: 50, height: 50 })).toBe(1);
  });
});
