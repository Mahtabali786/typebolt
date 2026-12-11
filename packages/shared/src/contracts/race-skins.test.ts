import { describe, expect, it } from "vitest";

import { isSkinUnlocked, RACE_SKINS, typingDisplaySchema } from "./typing-display.js";

describe("racer colourways", () => {
  const none = { races: 0, wins: 0, bestWpm: 0 };

  it("gives everyone the classic colours and nothing else", () => {
    expect(RACE_SKINS.filter((skin) => isSkinUnlocked(skin, none))).toEqual(["classic"]);
  });

  it("unlocks each one at its milestone", () => {
    expect(isSkinUnlocked("ember", { ...none, races: 9 })).toBe(false);
    expect(isSkinUnlocked("ember", { ...none, races: 10 })).toBe(true);
    expect(isSkinUnlocked("frost", { ...none, races: 50 })).toBe(true);
    expect(isSkinUnlocked("gold", { ...none, wins: 10 })).toBe(true);
    expect(isSkinUnlocked("neon", { ...none, bestWpm: 99.9 })).toBe(false);
    expect(isSkinUnlocked("neon", { ...none, bestWpm: 100 })).toBe(true);
  });

  it("repairs an unknown colourway in stored settings", () => {
    expect(typingDisplaySchema.parse({ raceSkin: "rainbow" }).raceSkin).toBe("classic");
  });
});
