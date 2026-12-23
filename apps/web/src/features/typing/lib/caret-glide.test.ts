import { describe, expect, it } from "vitest";

import { glideAt, pullFor, type GlideState } from "./caret-glide";

const CHAR = 17;

/** Types `keys` characters at an even rhythm; the caret's speed, sampled every 5 ms. */
function type(intervalMs: number, keys = 30) {
  let state: GlideState = { at: 0, x: 0, v: 0, target: 0, pull: pullFor(intervalMs) };
  const speeds: number[] = [];
  const behind: number[] = [];
  for (let key = 0; key < keys; key++) {
    const at = key * intervalMs;
    state = { ...state, ...glideAt(state, at), at, target: (key + 1) * CHAR };
    if (key < 10) continue; // up to speed
    for (let time = at; time < at + intervalMs; time += 5) {
      const now = glideAt(state, time);
      speeds.push(now.v);
      behind.push(state.target - now.x);
    }
  }
  return { speeds, behind };
}

describe("the caret's glide", () => {
  it("keeps moving between keys at ordinary speeds, never backwards", () => {
    for (const interval of [100, 140, 180]) {
      const { speeds } = type(interval);
      const even = CHAR / interval;
      expect(Math.min(...speeds)).toBeGreaterThan(even * 0.15);
      expect(Math.max(...speeds)).toBeLessThan(even * 2);
    }
  });

  it("stays within a character of the text, on average", () => {
    for (const interval of [80, 120, 200, 300]) {
      const { behind } = type(interval);
      expect(behind.reduce((sum, value) => sum + value, 0) / behind.length).toBeLessThan(CHAR);
    }
  });

  it("pulls evenly across ordinary rhythms, and firms up only for very fast typing", () => {
    expect(pullFor(250)).toBe(pullFor(110));
    expect(pullFor(80)).toBeGreaterThan(pullFor(110));
    expect(pullFor(1)).toBeLessThan(0.05);
  });

  it("carries its place and speed over when the target moves, and arrives", () => {
    const first: GlideState = { at: 0, x: 0, v: 0, target: CHAR, pull: 0.025 };
    const mid = glideAt(first, 60);
    const next: GlideState = { ...first, ...mid, at: 60, target: CHAR * 2 };
    expect(glideAt(next, 60).x).toBeCloseTo(mid.x, 6);
    expect(glideAt(next, 60).v).toBeCloseTo(mid.v, 6);
    expect(glideAt(next, 700).x).toBeCloseTo(CHAR * 2, 2);
  });

  it("never swings past the target, even arriving fast", () => {
    const state: GlideState = { at: 0, x: 0, v: 5, target: CHAR, pull: 0.02 };
    for (let time = 0; time < 600; time += 5) {
      expect(glideAt(state, time).x).toBeLessThanOrEqual(CHAR);
    }
  });
});
