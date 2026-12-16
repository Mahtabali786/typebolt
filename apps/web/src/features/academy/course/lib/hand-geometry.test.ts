import { describe, expect, it } from "vitest";

import {
  fingerOutline,
  fingerPose,
  handShapes,
  handShift,
  posedTip,
  PRESS_SCALE,
  touchPoint,
  type BoardMeasure,
} from "./hand-geometry";

const U = 40;
/** A board like the real one: home row keys one key apart, F and J two keys apart. */
const column = (index: number) => 100 + index * 1.12 * U;
const board: BoardMeasure = {
  u: U,
  height: 380,
  home: {
    "left-pinky": { x: column(0), y: 120 },
    "left-ring": { x: column(1), y: 120 },
    "left-middle": { x: column(2), y: 120 },
    "left-index": { x: column(3), y: 120 },
    "right-index": { x: column(6), y: 120 },
    "right-middle": { x: column(7), y: 120 },
    "right-ring": { x: column(8), y: 120 },
    "right-pinky": { x: column(9), y: 120 },
  },
  space: { x: column(4.5), y: 210 },
};

describe("hands on the keyboard", () => {
  const [left, right] = handShapes(board);

  it("rests each fingertip on its home key and each thumb on the space bar", () => {
    for (const finger of [...left.fingers, ...right.fingers]) {
      const key = board.home[finger.finger as keyof typeof board.home];
      // The traced hand keeps its own shape, so each tip is on its key, not at its centre.
      expect(Math.abs(finger.tip.x - key.x)).toBeLessThan(U * 0.3);
      expect(Math.abs(finger.tip.y - key.y)).toBeLessThan(U * 0.45);
      // Knuckles sit below the tips.
      expect(finger.base.y).toBeGreaterThan(finger.tip.y + U);
    }
    expect(Math.abs(left.thumb.tip.y - board.space.y)).toBeLessThan(U * 0.5);
    expect(left.thumb.tip.x).toBeLessThan(board.space.x);
    expect(right.thumb.tip.x).toBeGreaterThan(board.space.x);
  });

  it("orders the fingers pinky to index, the middle finger the longest", () => {
    expect(left.fingers.map((finger) => finger.finger)).toEqual([
      "left-pinky",
      "left-ring",
      "left-middle",
      "left-index",
    ]);
    expect(right.fingers[0]?.finger).toBe("right-pinky");
    const lengths = left.fingers.map((finger) => finger.length);
    expect(Math.max(...lengths)).toBe(lengths[2]);
    expect(Math.min(...lengths)).toBe(lengths[0]);
  });

  it("mirrors the right hand", () => {
    const middle = (column(2) + column(7)) / 2;
    left.fingers.forEach((finger, index) => {
      const twin = right.fingers[index];
      expect(twin?.length).toBeCloseTo(finger.length);
      expect(twin?.angle).toBeCloseTo(-finger.angle);
      expect((twin?.base.x ?? 0) - middle).toBeCloseTo(middle - finger.base.x);
    });
  });

  it("lands the fingertip exactly on the key it reaches for", () => {
    const middle = left.fingers[2];
    const index = left.fingers[3];
    if (!middle || !index) throw new Error("fingers");
    // E: one row up, a little left. T: one row up and a key and a half right.
    for (const [shape, key] of [
      [middle, { x: middle.tip.x - 0.25 * U, y: 120 - 1.12 * U }],
      [index, { x: index.tip.x + 1.25 * U, y: 120 - 1.12 * U }],
      [index, { x: index.tip.x + 0.5 * U, y: 120 + 1.12 * U }],
    ] as const) {
      const target = touchPoint(key, U);
      const shift = handShift(shape, target);
      const pose = fingerPose(shape, target, shift);
      const tip = posedTip(shape, pose, shift);
      expect(tip.x).toBeCloseTo(target.x, 3);
      expect(tip.y).toBeCloseTo(target.y, 3);
    }
  });

  it("moves the hand only part of the way and stretches up, shortens down", () => {
    const index = left.fingers[3];
    if (!index) throw new Error("finger");
    const up = touchPoint({ x: index.tip.x, y: 120 - 1.12 * U }, U);
    const shift = handShift(index, up);
    expect(Math.abs(shift.y)).toBeLessThan(1.12 * U * 0.4);
    expect(fingerPose(index, up, shift).scale).toBeGreaterThan(1);
    const down = touchPoint({ x: index.tip.x, y: 120 + 1.12 * U }, U);
    expect(fingerPose(index, down, handShift(index, down)).scale).toBeLessThan(1);
  });

  it("presses its own key with a small dip", () => {
    const pinky = right.fingers[0];
    if (!pinky) throw new Error("finger");
    expect(fingerPose(pinky, pinky.tip, { x: 0, y: 0 })).toEqual({
      rotate: 0,
      scale: PRESS_SCALE,
    });
  });

  it("keeps every finger joined to the palm: its root reaches inside the hand", () => {
    for (const finger of [...left.fingers, ...right.fingers, left.thumb]) {
      expect(finger.root).toBeGreaterThan(U * 0.5);
    }
  });

  it("draws closed finger outlines and a closed palm", () => {
    expect(fingerOutline(left.fingers[0] ?? left.thumb)).toMatch(/^M .* Z$/);
    expect(left.palm).toMatch(/^M .* Z$/);
  });

  it("keeps the reference's shape: the fingers fan out, the thumb sticks out sideways", () => {
    const angles = left.fingers.map((finger) => finger.angle);
    // Little finger leans out most, the index least (left hand: out is negative).
    expect(angles).toEqual([...angles].sort((a, b) => a - b));
    expect((angles[3] ?? 0) - (angles[0] ?? 0)).toBeGreaterThan(30);
    expect(left.thumb.angle).toBeGreaterThan(50);
    expect(right.thumb.angle).toBeLessThan(-50);
  });
});
