import { describe, expect, it } from "vitest";

import type { KeyReport, PerformanceProfile } from "../contracts/practice.js";
import type { KeyStat } from "../engine/types.js";
import { keyBenchmark, pressMsAt, wpmForPressMs } from "./benchmarks.js";
import { buildDrill } from "./drills.js";
import { keysToPractise, planForKeys } from "./key-plan.js";
import { buildKeyReport, rateKeys, type KeyDrillRun, type KeyRun } from "./key-report.js";
import type { PRACTICE_MODES } from "./modes.js";

const day = (n: number) => new Date(Date.UTC(2026, 0, n)).toISOString();
const stat = (presses: number, errors: number, ms: number): KeyStat => ({
  presses,
  errors,
  totalLatencyMs: presses * ms,
});
const run = (n: number, keys: Record<string, KeyStat>, wpm = 60): KeyRun => ({
  at: day(n),
  wpm,
  accuracy: 95,
  keys,
});

describe("key benchmarks", () => {
  it("matches the study it is taken from", () => {
    expect(pressMsAt(89.56)).toBeCloseTo(121.7);
    expect(pressMsAt(20.91)).toBeCloseTo(481.03);
    expect(keyBenchmark(51.56).accuracy).toBeCloseTo(92.52);
  });

  it("asks for faster and more accurate keys at every higher speed", () => {
    for (let wpm = 15; wpm < 160; wpm++) {
      const [slower, faster] = [keyBenchmark(wpm), keyBenchmark(wpm + 1)];
      expect(faster.responseMs).toBeLessThan(slower.responseMs);
      expect(faster.accuracy).toBeGreaterThanOrEqual(slower.accuracy);
      expect(wpmForPressMs(slower.responseMs)).toBeCloseTo(wpm, 1);
    }
  });
});

describe("key report", () => {
  it("measures the latest presses and compares them with the ones before", () => {
    const report = buildKeyReport(
      "en",
      [
        run(4, { e: stat(50, 1, 180) }),
        run(3, { e: stat(30, 0, 180), E: stat(10, 1, 200) }),
        run(2, { e: stat(50, 10, 260) }),
        run(1, { e: stat(40, 8, 260) }),
      ],
      [],
    );
    const e = report.keys.find((key) => key.key === "e");
    expect(e?.current).toMatchObject({ presses: 90, errors: 2 }); // capitals are the same key
    expect(e?.previous).toMatchObject({ presses: 90, errors: 18, accuracy: 80 });
    expect(e?.history.map((point) => point.at)).toEqual([day(1), day(2), day(3), day(4)]);
  });

  it("counts skipped characters as mistakes and measures evenness", () => {
    const even = { ...stat(20, 0, 100), timed: 20, cappedMs: 2000, cappedSquaredMs: 200_000 };
    const report = buildKeyReport("en", [run(1, { a: { ...even, missed: 5 } })], []);
    expect(report.keys[0]?.current).toMatchObject({
      presses: 25,
      errors: 5,
      accuracy: 80,
      responseMs: 100,
      consistency: 100,
      hesitations: 0,
    });
  });

  it("says so when evenness was not measured (older results)", () => {
    const report = buildKeyReport("en", [run(1, { a: stat(40, 0, 100) })], []);
    expect(report.keys[0]?.current).toMatchObject({ consistency: null, hesitations: null });
  });

  it("keeps drills apart: they show progress, not how the key does in real typing", () => {
    const drill = (n: number, errors: number): KeyDrillRun => ({
      at: day(n),
      keys: { b: stat(40, errors, 150) },
      mode: "single-key",
      level: 1,
      passed: true,
      focusKeys: ["b"],
    });
    const report = buildKeyReport(
      "en",
      [run(1, { b: stat(20, 4, 300) })],
      [drill(3, 0), drill(2, 10)],
    );
    expect(report.keys[0]?.current.accuracy).toBe(80);
    expect(report.keys[0]?.drills).toMatchObject({
      sessions: 2,
      first: { accuracy: 75 },
      latest: { accuracy: 100 },
    });
  });
});

const reportOf = (keys: Record<string, KeyStat>) => buildKeyReport("en", [run(1, keys)], []);

describe("key ratings", () => {
  const at60 = pressMsAt(60);
  const report = reportOf({
    a: stat(60, 0, at60 * 0.9),
    s: stat(60, 0, at60 * 1.1),
    d: stat(60, 0, at60 * 1.25),
    f: stat(60, 0, at60 * 2),
    j: stat(60, 20, at60 * 0.9),
    q: stat(5, 5, 900),
  });
  const { rated, unrated } = rateKeys(report, 60);
  const rating = (key: string) => rated.find((item) => item.key === key)?.rating;

  it("grades each key by how far it is below the benchmark, weakest first", () => {
    expect(["a", "s", "d", "f", "j"].map(rating)).toEqual([
      "excellent",
      "good",
      "needs-improvement",
      "weak",
      "weak",
    ]);
    expect(rated.at(-1)?.key).toBe("a");
    expect(unrated).toEqual(["q"]);
  });

  it("a key fast enough for one speed may be too slow for another", () => {
    const key = (wpm: number) => rateKeys(report, wpm).rated.find((item) => item.key === "d");
    expect(key(40)?.speedRating).toBe("excellent");
    expect(key(100)?.speedRating).toBe("weak");
  });

  it("does not call a key weak for a slip or two", () => {
    const slips = rateKeys(reportOf({ z: stat(15, 2, at60 * 0.9) }), 60).rated[0];
    expect(slips?.rating).toBe("needs-improvement");
  });
});

describe("practice plan", () => {
  const at60 = pressMsAt(60);
  const { rated } = rateKeys(
    reportOf({
      b: stat(60, 20, at60),
      n: stat(60, 15, at60),
      m: stat(60, 10, at60),
      v: stat(60, 8, at60),
      a: stat(60, 0, at60 * 0.8),
    }),
    60,
  );
  const drill = (passed: boolean): KeyReport["recentDrills"][number] => ({
    at: day(1),
    mode: "single-key",
    level: 1,
    passed,
    keys: ["b", "n"],
  });

  it("works on the three weakest keys, starting with each on its own", () => {
    const keys = keysToPractise(rated);
    expect(keys).toEqual(["b", "n", "m"]);
    const plan = planForKeys(keys, rated, []);
    expect(plan.priority).toBe("accuracy");
    expect(plan.steps.map((step) => step.mode)).toEqual([
      "single-key",
      "key-combinations",
      "accuracy",
    ]);
  });

  it("blames mistakes only on the keys that have them", () => {
    const mixed = rateKeys(
      reportOf({ w: stat(60, 25, at60), h: stat(60, 20, at60), o: stat(60, 0, at60 * 2) }),
      60,
    ).rated;
    const plan = planForKeys(["w", "h", "o"], mixed, []);
    expect(plan).toMatchObject({ priority: "accuracy", keys: ["w", "h", "o"] });
    expect([...plan.because].sort()).toEqual(["h", "w"]);
  });

  it("puts speed first when the keys are accurate but slow", () => {
    const slow = rateKeys(reportOf({ p: stat(60, 0, at60 * 2) }), 60).rated;
    const plan = planForKeys(["p"], slow, []);
    expect(plan.priority).toBe("speed");
    expect(plan.steps.at(-1)?.mode).toBe("speed");
  });

  it("moves on after two passes and steps back after two misses", () => {
    const keys = ["b", "n", "m"];
    const up = planForKeys(keys, rated, [drill(true), drill(true)]);
    expect(up).toMatchObject({ adjusted: "up" });
    expect(up.steps[0]?.mode).toBe("key-combinations");
    expect(planForKeys(keys, rated, [drill(false), drill(false)]).adjusted).toBe("down");
    expect(planForKeys(keys, rated, [drill(true), drill(false)]).adjusted).toBeNull();
  });
});

describe("key drills", () => {
  const profile: PerformanceProfile = {
    tests: 5,
    baseline: { wpm: 60, accuracy: 95, consistency: 80 },
    weakKeys: [],
    weakCombinations: [],
    difficultWords: [],
    findings: [],
    recommendedModes: [],
  };
  const drill = (mode: (typeof PRACTICE_MODES)[number], keys: string[], level = 1, minutes = 1) =>
    buildDrill({ mode, level, seed: 11, language: "en", profile, focusKeys: keys, minutes });
  const letters = Array.from("abcdefghijklmnopqrstuvwxyz");
  const KEYED = [
    "single-key",
    "key-combinations",
    "weak-keys",
    "sentences",
    "mixed-keys",
    "speed",
  ] as const;

  it.each(KEYED)("%s: every letter gets far more of itself than ordinary text", (mode) => {
    for (const letter of letters) {
      const { text, focusKeys } = drill(mode, [letter]);
      const chars = Array.from(text.toLowerCase().replaceAll(" ", ""));
      const share = chars.filter((char) => char === letter).length / chars.length;
      expect(share, `${mode} ${letter}: ${text.slice(0, 80)}`).toBeGreaterThan(0.04);
      expect(focusKeys).toEqual([letter]);
    }
  });

  it.each(KEYED)("%s: works on every chosen key", (mode) => {
    for (const keys of [
      ["q", "z", "x"],
      ["e", "b", "j"],
    ]) {
      const text = drill(mode, keys).text.toLowerCase();
      for (const key of keys) expect(text, `${mode} ${key}`).toContain(key);
    }
  });

  it("lasts about as long as asked at the user's speed", () => {
    for (const mode of KEYED) {
      for (const minutes of [1, 2]) {
        const taken = drill(mode, ["b", "p"], 2, minutes).text.length / 5 / 60;
        expect(taken, mode).toBeGreaterThan(minutes * 0.75);
        expect(taken, mode).toBeLessThan(minutes * 1.35);
      }
    }
  });

  it("builds drills in languages with other letters", () => {
    for (const mode of KEYED) {
      const { text } = buildDrill({
        mode,
        level: 2,
        seed: 5,
        language: "ur",
        profile,
        focusKeys: ["ک"],
      });
      expect(text, mode).toContain("ک");
      expect(text).not.toMatch(/[a-z]/);
    }
  });
});
