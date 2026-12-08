import { describe, expect, it } from "vitest";

import {
  DEFAULT_TYPING_DISPLAY,
  typingDisplayPatchSchema,
  typingDisplaySchema,
} from "./typing-display.js";

describe("typing display settings", () => {
  it("fills a missing document with the defaults", () => {
    expect(typingDisplaySchema.parse({})).toEqual(DEFAULT_TYPING_DISPLAY);
    expect(typingDisplaySchema.parse(null)).toEqual(DEFAULT_TYPING_DISPLAY);
    expect(typingDisplaySchema.parse("junk")).toEqual(DEFAULT_TYPING_DISPLAY);
  });

  it("keeps valid fields and repairs invalid ones one by one", () => {
    const parsed = typingDisplaySchema.parse({
      theme: "ocean",
      fontSize: 99,
      font: "comic-sans",
      accent: "#1F7FD1",
      motion: "calm",
      showStreak: "yes",
    });
    expect(parsed).toEqual({
      ...DEFAULT_TYPING_DISPLAY,
      theme: "ocean",
      accent: "#1F7FD1",
      motion: "calm",
    });
  });

  it("drops unknown stored fields", () => {
    expect(typingDisplaySchema.parse({ legacy: 1 })).toEqual(DEFAULT_TYPING_DISPLAY);
  });

  it("validates changes strictly", () => {
    expect(typingDisplayPatchSchema.parse({ fontSize: 30 })).toEqual({ fontSize: 30 });
    expect(typingDisplayPatchSchema.safeParse({ fontSize: 41 }).success).toBe(false);
    expect(typingDisplayPatchSchema.safeParse({ accent: "red" }).success).toBe(false);
    expect(typingDisplayPatchSchema.safeParse({ accent: null }).success).toBe(true);
    expect(typingDisplayPatchSchema.safeParse({ colour: "x" }).success).toBe(false);
  });
});
