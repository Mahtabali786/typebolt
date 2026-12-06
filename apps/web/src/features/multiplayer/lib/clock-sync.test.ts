import { describe, expect, it } from "vitest";

import { bestClockSample, toClockSample } from "./clock-sync";

describe("toClockSample", () => {
  it("computes offset assuming symmetric latency", () => {
    // Sent at 1000 (client), server stamped 5050, received at 1100 → rtt 100, one-way 50.
    expect(toClockSample({ clientSentAt: 1000, serverTime: 5050 }, 1100)).toEqual({
      rttMs: 100,
      offsetMs: 4000,
    });
  });
});

describe("bestClockSample", () => {
  it("picks the lowest round-trip sample", () => {
    const samples = [
      { offsetMs: 10, rttMs: 80 },
      { offsetMs: 4, rttMs: 20 },
      { offsetMs: 30, rttMs: 200 },
    ];
    expect(bestClockSample(samples)).toEqual({ offsetMs: 4, rttMs: 20 });
  });

  it("returns undefined for no samples", () => {
    expect(bestClockSample([])).toBeUndefined();
  });
});
