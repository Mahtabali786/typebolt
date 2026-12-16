import { describe, expect, it } from "vitest";

import { CARET_GLIDE_MS, glideFor } from "./caret-glide";

describe("glideFor", () => {
  it("uses the full glide for the first key and for slow typing", () => {
    expect(glideFor(Number.POSITIVE_INFINITY)).toBe(CARET_GLIDE_MS);
    expect(glideFor(400)).toBe(CARET_GLIDE_MS);
  });

  it("finishes before the next key at speed", () => {
    // 150 wpm: a key every 80 ms.
    expect(glideFor(80)).toBeLessThan(80);
    // 200 wpm: a key every 60 ms.
    expect(glideFor(60)).toBeLessThan(60);
  });

  it("never drops below a short slide, nor exceeds the full glide", () => {
    expect(glideFor(5)).toBeGreaterThanOrEqual(28);
    expect(glideFor(200)).toBeLessThanOrEqual(CARET_GLIDE_MS);
  });
});
