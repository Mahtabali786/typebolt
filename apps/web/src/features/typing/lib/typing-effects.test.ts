import { DEFAULT_TYPING_DISPLAY, raceEffectOf, TYPING_EFFECTS } from "@typinglab/shared";
import { describe, expect, it } from "vitest";

import {
  EFFECT_DURATION,
  effectDuration,
  effectMode,
  glyphFrame,
  pickEffect,
  particleCount,
} from "./typing-effects";

describe("typing effects", () => {
  it("picks random effects from the character's position, the same on every screen", () => {
    const picks = Array.from({ length: 200 }, (_, index) => pickEffect("random", index));
    expect(picks).toEqual(Array.from({ length: 200 }, (_, index) => pickEffect("random", index)));
    // Every effect turns up, and the choice changes from character to character.
    expect(new Set(picks).size).toBe(TYPING_EFFECTS.length);
    expect(pickEffect("glitch", 7)).toBe("glitch");
  });

  it("scales particles by density and time by speed", () => {
    expect(particleCount("mini-explosion", 0)).toBe(0);
    expect(particleCount("mini-explosion", 100)).toBeGreaterThan(
      particleCount("mini-explosion", 50),
    );
    expect(effectDuration("fly-away", 200)).toBeCloseTo(EFFECT_DURATION["fly-away"] / 2);
    expect(effectDuration("fly-away", 50)).toBeCloseTo(EFFECT_DURATION["fly-away"] * 2);
  });

  it("plays gently with reduced motion and not at all with motion or effects off", () => {
    // Effects are off by default; turned on here (as a race's settings can).
    const display = { ...DEFAULT_TYPING_DISPLAY, typingEffects: true };
    expect(effectMode(display, false)).toBe("full");
    expect(effectMode(display, true)).toBe("gentle");
    expect(effectMode({ ...display, reducedMotion: true }, false)).toBe("gentle");
    expect(effectMode({ ...display, motion: "off" }, false)).toBe("off");
    expect(effectMode({ ...display, typingEffects: false }, false)).toBe("off");
  });

  it("tells rivals the player's effect", () => {
    const display = { ...DEFAULT_TYPING_DISPLAY, typingEffects: true };
    expect(raceEffectOf(display)).toBe(display.typingEffect);
    expect(raceEffectOf({ ...display, typingEffectRandom: true })).toBe("random");
    expect(raceEffectOf({ ...display, typingEffects: false })).toBe("none");
  });

  it("starts every effect on the character and ends it gone", () => {
    for (const effect of [...TYPING_EFFECTS, "fade" as const]) {
      const start = glyphFrame(effect, 0, 0.6, 24);
      expect(start, effect).toMatchObject({ dx: 0, scaleX: 1, scaleY: 1, rotate: 0 });
      expect(Math.abs(start.dy), effect).toBeLessThan(0.01);
      expect(start.alpha, effect).toBeCloseTo(1);
      const end = glyphFrame(effect, 1, 0.6, 24);
      expect(Math.min(end.alpha, end.scaleX, end.scaleY), effect).toBeLessThan(0.02);
    }
  });

  it("pulls the character into the caret, and travels further with intensity", () => {
    const pulled = glyphFrame("magnetic-pull", 1, 0.6, 24, { x: 40, y: 0 });
    expect(pulled.dx).toBeCloseTo(40);
    expect(glyphFrame("fly-away", 0.8, 1, 24).dx).toBeGreaterThan(
      glyphFrame("fly-away", 0.8, 0.1, 24).dx,
    );
  });
});
