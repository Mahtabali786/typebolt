import { describe, expect, it } from "vitest";

import { weakestKeys } from "./insights";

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
