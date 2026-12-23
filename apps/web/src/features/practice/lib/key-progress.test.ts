import { buildKeyReport, rateKeys, type KeyRun } from "@typinglab/shared";
import { describe, expect, it } from "vitest";

import { benchmarkWpm } from "./benchmark-store";
import { keyChange, readiness } from "./key-progress";

const run = (day: number, keys: Record<string, [errors: number, ms: number]>): KeyRun => ({
  at: new Date(Date.UTC(2026, 0, day)).toISOString(),
  wpm: 52,
  accuracy: 95,
  keys: Object.fromEntries(
    Object.entries(keys).map(([key, [errors, ms]]) => [
      key,
      { presses: 100, errors, totalLatencyMs: 100 * ms },
    ]),
  ),
});

describe("key progress", () => {
  const report = buildKeyReport(
    "en",
    [
      run(2, { a: [1, 150], b: [4, 150], c: [20, 150], d: [2, 150] }),
      run(1, { a: [20, 260], b: [4, 151], c: [5, 150] }),
    ],
    [],
  );
  const { rated, benchmark } = rateKeys(report, 52);
  const change = (name: string) => {
    const key = rated.find((item) => item.key === name);
    return key ? (keyChange(key)?.direction ?? null) : undefined;
  };

  it("tells gains and losses from noise", () => {
    expect(change("a")).toBe("better");
    expect(change("b")).toBe("same");
    expect(change("c")).toBe("worse");
    expect(change("d")).toBeNull(); // nothing earlier to compare with
  });

  it("counts the keys ready now and before", () => {
    expect(readiness(rated, benchmark)).toEqual({
      ready: 3,
      total: 4,
      compared: 3,
      comparedNow: 2,
      comparedBefore: 2,
    });
  });

  it("works out the speed to measure against", () => {
    const choice = { method: "average", targetWpm: 80, standard: "fast" } as const;
    expect(benchmarkWpm(choice, report)).toBe(52);
    expect(benchmarkWpm(choice, undefined)).toBe(50);
    expect(benchmarkWpm({ ...choice, method: "target", targetWpm: 999 }, report)).toBe(160);
    expect(benchmarkWpm({ ...choice, method: "standard" }, report)).toBe(80);
  });
});
