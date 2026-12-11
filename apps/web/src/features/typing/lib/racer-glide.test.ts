import { describe, expect, it } from "vitest";

import { GLIDE, stepGlide, updateTarget, type GlideTrack } from "./racer-glide";

/** Runs the animation at 60 fps for `ms`, starting at `from`. */
function animate(
  track: GlideTrack,
  from: number,
  ms: number,
): { track: GlideTrack; path: number[] } {
  const path: number[] = [];
  let current = track;
  for (let t = from + 16; t <= from + ms; t += 16) {
    current = stepGlide(current, t, 0.016);
    path.push(current.shown);
  }
  return { track: current, path };
}

describe("racer caret glide", () => {
  it("keeps moving between updates instead of stopping and jumping", () => {
    // A 60 wpm typist (5 characters a second), reported every 500 ms, sometimes late.
    let track = updateTarget(undefined, 0, 0, 60);
    let now = 0;
    let target = 0;
    const path: number[] = [];
    for (const gap of [500, 500, 700, 400, 500, 650, 500]) {
      const run = animate(track, now, gap);
      path.push(...run.path);
      now += gap;
      target += (5 * gap) / 1000;
      track = updateTarget(run.track, target, now);
    }
    const steps = path.slice(1).map((value, index) => value - (path[index] ?? value));
    // Never backwards, and never stands still for long while the typist types.
    expect(Math.min(...steps)).toBeGreaterThanOrEqual(0);
    let still = 0;
    let longest = 0;
    for (const step of steps) {
      still = step < 1e-6 ? still + 1 : 0;
      longest = Math.max(longest, still);
    }
    expect(longest * 16).toBeLessThan(150);
    // And no lurches: no frame moves more than a few times the average.
    const average = steps.reduce((sum, step) => sum + step, 0) / steps.length;
    expect(Math.max(...steps)).toBeLessThan(average * 4);
  });

  it("stops at what was typed when the racer pauses", () => {
    let track = updateTarget(undefined, 0, 0, 60);
    track = updateTarget(track, 2.5, 500);
    const { track: after } = animate(track, 500, 3000);
    expect(after.shown).toBeLessThanOrEqual(2.5 + after.speed * GLIDE.leadSeconds + 1e-9);
    // Long after the pause it hasn't crept on.
    const { track: later } = animate(after, 3500, 2000);
    expect(later.shown).toBe(after.shown);
  });

  it("catches up quickly when far behind, and moves back on a big correction", () => {
    const behind = updateTarget(updateTarget(undefined, 0, 0, 60), 20, 500);
    const { track } = animate(behind, 500, 1000);
    expect(track.shown).toBeGreaterThan(19);
    // Shown at 30, but the server says 22: well behind, so the caret moves back.
    const corrected = updateTarget({ ...track, shown: 30 }, 22, 1600);
    expect(corrected.shown).toBe(22);
  });
});
