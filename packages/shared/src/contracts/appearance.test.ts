import { describe, expect, it } from "vitest";

import {
  appearancePatchSchema,
  appearanceSchema,
  applyExperienceMode,
  DEFAULT_APPEARANCE,
  EXPERIENCE_PRESETS,
} from "./appearance.js";
import { typingDisplaySchema } from "./typing-display.js";

describe("appearance settings", () => {
  it("fills missing documents with the defaults, inside the display document too", () => {
    expect(appearanceSchema.parse(undefined)).toEqual(DEFAULT_APPEARANCE);
    expect(typingDisplaySchema.parse({}).appearance).toEqual(DEFAULT_APPEARANCE);
  });

  it("repairs fields one by one and drops unknown or repeated options", () => {
    const parsed = appearanceSchema.parse({
      theme: "obsidian",
      background: "lava-lamp",
      effects: ["ripples", "ripples", "sparkles", 3],
      intensity: 400,
      accent: "#12AB34",
    });
    expect(parsed).toEqual({
      ...DEFAULT_APPEARANCE,
      theme: "obsidian",
      effects: ["ripples"],
      accent: "#12AB34",
    });
  });

  it("applies a mode over the theme and accent, and validates changes strictly", () => {
    const mine = { ...DEFAULT_APPEARANCE, theme: "forest" as const, accent: "#123456" };
    const immersive = applyExperienceMode(mine, "immersive");
    expect(immersive).toMatchObject({ theme: "forest", accent: "#123456", mode: "immersive" });
    expect(immersive.background).toBe(EXPERIENCE_PRESETS.immersive.background);
    expect(appearancePatchSchema.safeParse(immersive).success).toBe(true);
    expect(appearancePatchSchema.safeParse({ ...immersive, speed: 1 }).success).toBe(false);
    expect(appearancePatchSchema.safeParse({ ...immersive, glitter: true }).success).toBe(false);
  });
});
