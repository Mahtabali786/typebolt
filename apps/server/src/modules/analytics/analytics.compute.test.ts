import { describe, expect, it } from "vitest";

import {
  aggregateMistakes,
  improvementDirection,
  strongest,
  toKeyAnalytics,
  usableTrend,
  weakest,
} from "./analytics.compute.js";

const key = (sequence: string, presses: number, errors: number, latencyMs: number) =>
  toKeyAnalytics({ sequence, presses, errors, latency: BigInt(latencyMs * presses) });

describe("key analytics", () => {
  it("derives accuracy and average latency", () => {
    expect(key("a", 200, 10, 120)).toEqual({
      key: "a",
      presses: 200,
      errors: 10,
      accuracy: 95,
      averageLatencyMs: 120,
    });
  });

  const keys = [
    key("a", 200, 2, 110),
    key("b", 80, 12, 300),
    key("v", 60, 9, 280),
    key("q", 3, 3, 900),
    key(" ", 400, 40, 90),
  ];

  it("ranks weakest by accuracy, ignoring rare keys and space", () => {
    expect(weakest(keys, 2, 20).map((entry) => entry.key)).toEqual(["b", "v"]);
  });

  it("ranks strongest by accuracy then speed", () => {
    expect(strongest(keys, 1, 20).map((entry) => entry.key)).toEqual(["a"]);
  });
});

describe("aggregateMistakes", () => {
  it("collects repeated whole-word mistakes as patterns", () => {
    const result = aggregateMistakes([
      { expected: "the", typed: "teh" },
      { expected: "The", typed: "teh" },
      { expected: "cat", typed: "cot" },
      { expected: "and", typed: "" },
    ]);
    expect(result.wordPatterns[0]).toEqual({ expected: "the", typed: "teh", count: 2 });
    expect(result.wordPatterns).toHaveLength(2);
  });

  it("counts kinds, substitutions and problem words", () => {
    const result = aggregateMistakes([
      { expected: "the", typed: "teh" },
      { expected: "The", typed: "teh" },
      { expected: "cat", typed: "cot" },
      { expected: "hat", typed: "hot" },
      { expected: "their", typed: "thir" },
    ]);
    expect(result.analysed).toBe(5);
    expect(Object.fromEntries(result.kinds.map((entry) => [entry.kind, entry.count]))).toEqual({
      transposition: 1, // the → teh
      substitution: 3, // The → teh (three positions differ), cat → cot, hat → hot
      omission: 1, // their → thir
    });
    expect(result.substitutions[0]).toEqual({ expected: "a", typed: "o", count: 2 });
    expect(result.words[0]).toEqual({ word: "the", count: 2 });
  });
});

describe("trend", () => {
  it("requires enough tests and days", () => {
    expect(usableTrend(2, 4, 10)).toBeNull();
    expect(usableTrend(2, 10, 1)).toBeNull();
    expect(usableTrend(2, 10, 10)).toBe(2);
  });

  it("classifies the direction with a noise band", () => {
    expect(improvementDirection(1.2)).toBe("improving");
    expect(improvementDirection(0.2)).toBe("steady");
    expect(improvementDirection(-3)).toBe("declining");
    expect(improvementDirection(null)).toBe("insufficient-data");
  });
});
