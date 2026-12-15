import { describe, expect, it } from "vitest";

import { drillKeys, practiceHref, weakestKeys } from "./insights";

describe("weakestKeys", () => {
  const stats = {
    a: { presses: 20, errors: 1, totalLatencyMs: 2000 },
    b: { presses: 10, errors: 2, totalLatencyMs: 3000 },
    v: { presses: 10, errors: 2, totalLatencyMs: 2500 },
    q: { presses: 2, errors: 2, totalLatencyMs: 900 }, // too few presses to judge
    " ": { presses: 40, errors: 10, totalLatencyMs: 4000 }, // space is not a key to drill
    e: { presses: 30, errors: 0, totalLatencyMs: 9000 },
  };

  it("ranks by error rate, then by slowness, ignoring rare keys and space", () => {
    expect(weakestKeys(stats).map((key) => key.key)).toEqual(["b", "v", "a"]);
  });

  it("reports rates and average latency", () => {
    expect(weakestKeys(stats, 1)[0]).toEqual({
      key: "b",
      presses: 10,
      errorRate: 0.2,
      averageLatencyMs: 300,
    });
  });
});

const stat = (
  presses: number,
  errors: number,
  latency: number,
): { presses: number; errors: number; totalLatencyMs: number } => ({
  presses,
  errors,
  totalLatencyMs: presses * latency,
});

describe("drillKeys", () => {
  it("puts mistyped letters first, then clearly slow ones, each letter once", () => {
    const keys = drillKeys({
      f: stat(10, 3, 150),
      F: stat(4, 1, 150),
      j: stat(10, 1, 150),
      k: stat(10, 0, 400),
      a: stat(30, 0, 140),
      e: stat(30, 0, 150),
      " ": stat(40, 5, 900),
      ",": stat(5, 2, 300),
    });
    expect(keys.map((key) => key.key)).toEqual(["f", "j", "k"]);
    expect(keys[0]).toMatchObject({ reason: "errors", detail: "30% missed" });
    expect(keys[2]?.reason).toBe("slow");
  });

  it("finds nothing in a clean, even run", () => {
    expect(drillKeys({ a: stat(20, 0, 150), s: stat(20, 0, 155) })).toEqual([]);
  });

  it("links to the practice plan for the letters", () => {
    expect(practiceHref(["f", "j"])).toBe("/practice?keys=fj");
  });
});
