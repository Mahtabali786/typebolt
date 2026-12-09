import { DEFAULT_TYPING_DISPLAY, MOTION_LEVELS, MOTION_PRESET_SETTINGS } from "@typinglab/shared";
import { describe, expect, it } from "vitest";

import { motionPreset } from "./motion";
import { isCustomised, presetPatch } from "./motion-presets";

describe("motion presets", () => {
  it("gives every preset but Off its own timings", () => {
    const presets = MOTION_LEVELS.filter((level) => level !== "off").map((level) =>
      JSON.stringify(motionPreset(level)),
    );
    expect(new Set(presets).size).toBe(presets.length);
  });

  it("scales distances with intensity, never timings", () => {
    const low = motionPreset("playful", "low");
    const high = motionPreset("playful", "high");
    expect(Math.abs(high.pop.y)).toBeGreaterThan(Math.abs(low.pop.y));
    expect(high.pop.scale).toBeGreaterThan(low.pop.scale);
    expect(high.shake.x).toBeGreaterThan(low.shake.x);
    expect(high.pop.duration).toBe(low.pop.duration);
    expect(high.caret).toEqual(low.caret);
  });

  it("applies a preset's choices and effects, and resets customisation", () => {
    const patch = presetPatch("retro");
    expect(patch.display).toMatchObject({
      motion: "retro",
      ...MOTION_PRESET_SETTINGS.retro.custom,
      ...MOTION_PRESET_SETTINGS.retro.effects,
    });
    // Retro's caret blinks and jumps; Smooth's glides.
    expect(patch.smoothCaret).toBe(false);
    expect(presetPatch("smooth").smoothCaret).toBe(true);

    const display = { ...DEFAULT_TYPING_DISPLAY, ...patch.display };
    expect(isCustomised(display)).toBe(false);
    expect(isCustomised({ ...display, wordAnimation: "none" })).toBe(true);
  });
});
