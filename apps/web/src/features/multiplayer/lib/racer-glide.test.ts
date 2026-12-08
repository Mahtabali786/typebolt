import { describe, expect, it } from "vitest";

import { glideStep, MAX_LEAD_MS, observeUpdate, type GlideState } from "./racer-glide";

const start: GlideState = { shown: 0, last: 0, at: 0, speed: 0 };

describe("racer glide", () => {
  it("measures speed from successive updates and carries the racer forward between them", () => {
    let state = observeUpdate(start, 0, 1000);
    state = observeUpdate(state, 0.1, 1500); // 0.1 in 500 ms
    expect(state.speed).toBeCloseTo(0.5 * (0.1 / 500));
    // Between updates the drawn position moves on past the last one...
    let shown = state.shown;
    for (let now = 1516; now <= 1900; now += 16) {
      state = { ...state, shown };
      shown = glideStep(state, now, 16);
    }
    expect(shown).toBeGreaterThan(0.1);
    // ...but never further than the speed allows over MAX_LEAD_MS.
    expect(shown).toBeLessThanOrEqual(0.1 + state.speed * MAX_LEAD_MS + 1e-9);
  });

  it("never draws past the finish, and shows a correction backwards at once", () => {
    const fast: GlideState = { shown: 0.98, last: 0.99, at: 0, speed: 0.01 };
    expect(glideStep(fast, 500, 16)).toBeLessThanOrEqual(1);
    const corrected = observeUpdate({ shown: 0.6, last: 0.6, at: 100, speed: 0.001 }, 0.5, 600);
    expect(corrected.shown).toBe(0.5);
    expect(corrected.speed).toBe(0);
  });

  it("slows down when the racer stops typing", () => {
    const moving: GlideState = { shown: 0.4, last: 0.4, at: 1000, speed: 0.0002 };
    expect(observeUpdate(moving, 0.4, 1500).speed).toBeLessThan(moving.speed);
  });
});
