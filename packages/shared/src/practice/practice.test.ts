import { describe, expect, it } from "vitest";

import type { KeyAnalytics } from "../contracts/analytics.js";
import { buildTest } from "../text/build.js";
import { DEFAULT_TEST_SETUP } from "../text/setup.js";
import { analyzePerformance, type PerformanceInput, type RecentTest } from "./analysis.js";
import { buildDrill, drillPassed, nextLevel } from "./drills.js";
import { PRACTICE_MODES } from "./modes.js";

const key = (name: string, presses: number, errors: number, latency = 150): KeyAnalytics => ({
  key: name,
  presses,
  errors,
  accuracy: ((presses - errors) / presses) * 100,
  averageLatencyMs: latency,
});

const test = (
  wpm: number,
  accuracy: number,
  consistency = 85,
  durationMs = 30_000,
): RecentTest => ({
  wpm,
  accuracy,
  consistency,
  durationMs,
});

const letters = "abcdefghijklmnopqrstuvwxyz".split("").map((letter) => key(letter, 100, 2));

const input = (overrides: Partial<PerformanceInput> = {}): PerformanceInput => ({
  keys: letters,
  bigrams: [],
  recent: Array.from({ length: 8 }, () => test(60, 97)),
  substitutions: [],
  words: [],
  ...overrides,
});

describe("analyzePerformance", () => {
  it("finds weak keys against the user's own average, merging letter case", () => {
    const profile = analyzePerformance(
      input({ keys: [...letters.filter((k) => k.key !== "q"), key("q", 20, 6), key("Q", 10, 3)] }),
    );
    expect(profile.weakKeys).toContain("q");
    expect(profile.findings[0]).toMatchObject({
      kind: "weak-keys",
      severity: "high",
      mode: "weak-keys",
    });
  });

  it("ignores keys with too few presses to judge", () => {
    const profile = analyzePerformance(
      input({ keys: [...letters, key("z", 5, 4)].filter((k) => k.key !== "z" || k.presses === 5) }),
    );
    expect(profile.weakKeys).not.toContain("z");
  });

  it("reports slow keys", () => {
    const profile = analyzePerformance(
      input({ keys: [...letters.filter((k) => k.key !== "x"), key("x", 40, 0, 400)] }),
    );
    expect(profile.weakKeys).toContain("x");
  });

  it("detects declining accuracy from the most recent tests", () => {
    const recent = [
      test(60, 92),
      test(60, 93),
      test(60, 92),
      test(60, 97),
      test(60, 98),
      test(60, 97),
    ];
    const finding = analyzePerformance(input({ recent })).findings.find(
      (f) => f.kind === "declining-accuracy",
    );
    expect(finding).toMatchObject({ mode: "accuracy" });
    expect(finding?.severity).toBe("high");
  });

  it("detects uneven pace within or across tests", () => {
    const within = analyzePerformance(
      input({ recent: Array.from({ length: 6 }, () => test(60, 97, 55)) }),
    );
    expect(within.findings.map((f) => f.kind)).toContain("inconsistent-speed");
    const across = analyzePerformance(
      input({ recent: [test(40, 97), test(80, 97), test(45, 97), test(85, 97), test(50, 97)] }),
    );
    expect(across.findings.map((f) => f.kind)).toContain("inconsistent-speed");
  });

  it("flags weak character classes: capitals, punctuation, numbers", () => {
    const profile = analyzePerformance(
      input({ keys: [...letters, key("T", 20, 5), key(",", 30, 8), key("7", 15, 0)] }),
    );
    const kinds = profile.findings.map((f) => f.kind);
    expect(kinds).toContain("capitalization");
    expect(kinds).toContain("punctuation");
    expect(kinds).not.toContain("numbers");
  });

  it("detects weak letter pairs and recommends coordination practice", () => {
    const profile = analyzePerformance(
      input({ bigrams: [key("th", 40, 1), key("ie", 20, 6), key("er", 30, 0)] }),
    );
    expect(profile.weakCombinations).toEqual(["ie"]);
    expect(profile.recommendedModes).toContain("finger-coordination");
  });

  it("detects a stamina drop in longer tests", () => {
    const recent = [
      test(50, 97, 85, 60_000),
      test(50, 97, 85, 120_000),
      test(62, 97),
      test(63, 97),
    ];
    expect(analyzePerformance(input({ recent })).findings.map((f) => f.kind)).toContain("stamina");
  });

  it("suggests speed when accuracy is solid and nothing serious is wrong", () => {
    const profile = analyzePerformance(input());
    expect(profile.findings).toEqual([expect.objectContaining({ kind: "ready-for-speed" })]);
    expect(profile.recommendedModes).toEqual(["speed"]);
  });

  it("works without any data", () => {
    const profile = analyzePerformance({
      keys: [],
      bigrams: [],
      recent: [],
      substitutions: [],
      words: [],
    });
    expect(profile).toMatchObject({
      tests: 0,
      baseline: { wpm: null },
      findings: [],
      recommendedModes: ["accuracy"],
    });
  });

  it("orders findings by severity", () => {
    const recent = [
      test(60, 85),
      test(60, 86),
      test(60, 85),
      test(60, 97),
      test(60, 98),
      test(60, 97),
    ];
    const profile = analyzePerformance(input({ recent, words: [{ word: "their", count: 2 }] }));
    const severities = profile.findings.map((f) => f.severity);
    expect(severities).toEqual(
      [...severities].sort(
        (a, b) => ["high", "medium", "low"].indexOf(a) - ["high", "medium", "low"].indexOf(b),
      ),
    );
  });
});

describe("buildDrill", () => {
  const profile = analyzePerformance(
    input({
      keys: [...letters.filter((k) => k.key !== "q"), key("q", 40, 12)],
      words: [{ word: "through", count: 3 }],
    }),
  );

  it("is deterministic for the same request", () => {
    const request = {
      mode: "weak-keys" as const,
      level: 2,
      seed: 42,
      language: "en" as const,
      profile,
    };
    expect(buildDrill(request)).toEqual(buildDrill(request));
    expect(buildDrill({ ...request, seed: 43 }).text).not.toBe(buildDrill(request).text);
  });

  it("builds a playable text for every mode and level", () => {
    for (const mode of PRACTICE_MODES) {
      for (const level of [1, 5]) {
        const drill = buildDrill({ mode, level, seed: 7, language: "en", profile });
        expect(drill.text.length).toBeGreaterThan(20);
        const built = buildTest(
          { ...DEFAULT_TEST_SETUP, mode: "custom", customText: drill.text },
          1,
        );
        expect(built.engine.text).toBe(drill.text);
      }
    }
  });

  it("drills keys chosen for it (a result's weakest) instead of the profile's", () => {
    const drill = buildDrill({
      mode: "weak-keys",
      level: 3,
      seed: 5,
      language: "en",
      profile,
      focusKeys: ["j", "k", "j"],
    });
    expect(drill.focusKeys).toEqual(["j", "k"]);
    expect(drill.description).toContain("J and K");
    const words = drill.text.split(" ");
    const focused = words.filter((word) => /[jk]/.test(word)).length;
    expect(focused / words.length).toBeGreaterThan(0.5);
    const accuracy = buildDrill({
      mode: "accuracy",
      level: 1,
      seed: 5,
      language: "en",
      profile,
      focusKeys: ["z"],
    });
    expect(accuracy.focusKeys).toEqual(["z"]);
  });

  it("packs weak-key drills with the weak keys", () => {
    const drill = buildDrill({ mode: "weak-keys", level: 5, seed: 1, language: "en", profile });
    expect(drill.focusKeys).toContain("q");
    expect(drill.text.split(" ").filter((word) => word.includes("q")).length).toBeGreaterThan(5);
  });

  it("drills the user's own difficult words only when they are dictionary words", () => {
    const own = buildDrill({ mode: "difficult-words", level: 3, seed: 1, language: "en", profile });
    expect(own.text.split(" ")).toContain("through");
    const privateWords = { ...profile, difficultWords: ["zxqvprivate"] };
    expect(
      buildDrill({
        mode: "difficult-words",
        level: 3,
        seed: 1,
        language: "en",
        profile: privateWords,
      }).text,
    ).not.toContain("zxqvprivate");
  });

  it("raises targets with the level", () => {
    const low = buildDrill({ mode: "accuracy", level: 1, seed: 1, language: "en", profile });
    const high = buildDrill({ mode: "accuracy", level: 5, seed: 1, language: "en", profile });
    expect(high.targets.accuracy).toBeGreaterThan(low.targets.accuracy);
    expect(high.stopOnError).toBe(true);
    const speed = buildDrill({ mode: "speed", level: 3, seed: 1, language: "en", profile });
    expect(speed.targets.wpm).toBeGreaterThan(profile.baseline.wpm ?? 0);
  });

  it("chooses the daily drill from the recommendations", () => {
    const drill = buildDrill({ mode: "daily", level: 1, seed: 3, language: "en", profile });
    expect(profile.recommendedModes).toContain(drill.basedOn);
    expect(drill.mode).toBe("daily");
  });

  it("supports scripts without capitals", () => {
    const drill = buildDrill({
      mode: "capitalization",
      level: 2,
      seed: 1,
      language: "ur",
      profile,
    });
    expect(drill.text).not.toMatch(/[A-Za-z]/);
  });
});

describe("levels and verdicts", () => {
  it("steps up after two passes and down after two failures at the current level", () => {
    expect(nextLevel([])).toBe(1);
    expect(
      nextLevel([
        { level: 2, passed: true },
        { level: 2, passed: true },
      ]),
    ).toBe(3);
    expect(
      nextLevel([
        { level: 3, passed: true },
        { level: 2, passed: true },
      ]),
    ).toBe(3);
    expect(
      nextLevel([
        { level: 3, passed: false },
        { level: 3, passed: false },
      ]),
    ).toBe(2);
    expect(
      nextLevel([
        { level: 5, passed: true },
        { level: 5, passed: true },
      ]),
    ).toBe(5);
    expect(
      nextLevel([
        { level: 1, passed: false },
        { level: 1, passed: false },
      ]),
    ).toBe(1);
  });

  it("passes only when both targets are met", () => {
    expect(drillPassed({ wpm: 40, accuracy: 95 }, { wpm: 41, accuracy: 95 })).toBe(true);
    expect(drillPassed({ wpm: 40, accuracy: 95 }, { wpm: 39, accuracy: 99 })).toBe(false);
    expect(drillPassed({ wpm: null, accuracy: 95 }, { wpm: 5, accuracy: 96 })).toBe(true);
  });
});
