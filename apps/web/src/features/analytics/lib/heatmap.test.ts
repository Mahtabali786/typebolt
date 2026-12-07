import { describe, expect, it } from "vitest";

import { byPhysicalKey, intensities } from "./heatmap";

const key = (char: string, presses: number, errors: number, averageLatencyMs: number) => ({
  key: char,
  presses,
  errors,
  accuracy: (100 * (presses - errors)) / presses,
  averageLatencyMs,
});

describe("byPhysicalKey", () => {
  it("folds shifted characters into their physical key, weighting latency by presses", () => {
    const stats = byPhysicalKey([key("a", 30, 3, 100), key("A", 10, 1, 300)], "qwerty-us");
    expect(stats.get("2:0")).toEqual({
      id: "2:0",
      chars: ["a", "A"],
      presses: 40,
      errors: 4,
      accuracy: 90,
      averageLatencyMs: 150,
    });
  });

  it("follows the layout and ignores characters not on the board", () => {
    const stats = byPhysicalKey([key("u", 10, 0, 100), key("ب", 10, 0, 100)], "dvorak");
    expect([...stats.keys()]).toEqual(["2:3"]);
  });
});

describe("intensities", () => {
  const stats = byPhysicalKey(
    [key("a", 100, 0, 100), key("b", 50, 10, 300), key("c", 20, 1, 200), key("q", 2, 2, 900)],
    "qwerty-us",
  );

  it("colours mistakes by error rate, capped at 20%", () => {
    const mistakes = intensities(stats, "mistakes");
    expect(mistakes.get("2:0")).toBe(0);
    expect(mistakes.get("3:4")).toBe(1); // b: 20% errors
    expect(mistakes.get("3:2")).toBeCloseTo(0.25); // c: 5%
  });

  it("leaves keys with too few presses uncoloured", () => {
    expect(intensities(stats, "usage").has("1:0")).toBe(false); // q: 2 presses
  });

  it("ranks speed and strength against the user's own keys", () => {
    expect(intensities(stats, "speed").get("3:4")).toBe(1); // b is the slowest
    expect(intensities(stats, "strength").get("2:0")).toBe(1); // a: most accurate and fastest
    expect(intensities(stats, "usage").get("2:0")).toBe(1);
  });
});
