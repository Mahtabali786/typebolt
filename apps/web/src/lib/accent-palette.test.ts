import { describe, expect, it } from "vitest";

import { paletteFor } from "./accent-palette";

describe("accent palette", () => {
  it("builds shades of the accent", () => {
    const palette = paletteFor("#2563eb");
    expect(palette.accent).toBe("#2563eb");
    expect(palette.palest).toBe("#dee8fc");
    expect(palette.deep).toBe("#1e4fbc");
    expect(palette.white).toBe("#ffffff");
  });

  it("turns the hue a little either way for variety", () => {
    const palette = paletteFor("#ff0000");
    expect(palette.warm).not.toBe(palette.accent);
    expect(palette.cool).not.toBe(palette.accent);
    expect(palette.warm).toMatch(/^#ff00[0-9a-f]{2}$/);
    expect(palette.cool).toMatch(/^#ff[0-9a-f]{2}00$/);
  });

  it("reads short hex and keeps greys grey", () => {
    expect(paletteFor("#fc0").accent).toBe("#ffcc00");
    expect(paletteFor("#808080").warm).toBe("#808080");
  });
});
