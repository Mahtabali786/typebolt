import { describe, expect, it } from "vitest";

import { TypingEngine } from "./engine.js";
import { keysOf, typeKeys } from "./test-support.js";

/** "abcd abcd …": 5 keys (with separator) per word. */
const LONG_TEXT = Array.from({ length: 200 }, () => "abcd").join(" ");

/** Keys for `count` keystrokes of LONG_TEXT. */
const longKeys = (count: number) => keysOf(LONG_TEXT).slice(0, count);

const timed = (durationMs: number) =>
  new TypingEngine({ text: LONG_TEXT, mode: "time", durationMs });

describe("time mode", () => {
  it("requires a positive duration", () => {
    expect(() => new TypingEngine({ text: "a", mode: "time" })).toThrow(RangeError);
    expect(() => new TypingEngine({ text: "a", mode: "time", durationMs: 0 })).toThrow(RangeError);
  });

  it("does not start the clock until the first keystroke", () => {
    const engine = timed(15_000);
    expect(engine.snapshot(5000)).toMatchObject({
      status: "idle",
      elapsedMs: 0,
      remainingMs: 15_000,
    });
    engine.insert("a", 7000);
    expect(engine.remainingMs(12_000)).toBe(10_000);
  });

  it("ends exactly at the boundary even when the tick arrives late", () => {
    const engine = timed(3000);
    typeKeys(engine, longKeys(30)); // keys at 0..2900
    expect(engine.tick(2999)).toBe(false);
    expect(engine.tick(3750)).toBe(true); // 750 ms late
    const result = engine.result();
    expect(result.durationMs).toBe(3000);
    // 30 keys = 6 words incl. separators; all correct → (30/5)/(3/60) = 120.
    expect(result.correctChars).toBe(30);
    expect(result.wpm).toBeCloseTo(120, 10);
  });

  it("rejects keystrokes stamped after the end", () => {
    const engine = timed(1000);
    engine.insert("a", 0);
    expect(engine.insert("b", 1000)).toMatchObject({
      accepted: false,
      reason: "time-up",
      finished: true,
    });
    expect(engine.result().keystrokes).toBe(1);
  });

  it("does not count the untyped rest of the current word as missed", () => {
    const engine = timed(1000);
    typeKeys(engine, keysOf("abcd ab")); // stopped mid-word
    engine.tick(1000);
    expect(engine.result()).toMatchObject({ missedChars: 0, correctChars: 7, wordsCompleted: 1 });
  });

  it("ends early if the typist runs out of text", () => {
    const engine = new TypingEngine({ text: "ab", mode: "time", durationMs: 30_000 });
    typeKeys(engine, ["a", "b"]);
    expect(engine.result().durationMs).toBe(100);
  });

  it("can append text so the typist never runs out", () => {
    const engine = new TypingEngine({ text: "ab", mode: "time", durationMs: 30_000 });
    engine.appendText("cd ef");
    typeKeys(engine, keysOf("ab cd"));
    expect(engine.status).toBe("running");
    expect(engine.snapshot(500).words).toHaveLength(3);
  });

  it("reports progress as time used", () => {
    const engine = timed(4000);
    engine.insert("a", 0);
    expect(engine.snapshot(1000).progress).toBe(0.25);
  });
});

describe("monotonic clock", () => {
  it("never lets time run backwards", () => {
    const engine = new TypingEngine({ text: "abc", mode: "words" });
    engine.insert("a", 1000);
    engine.insert("b", 900); // out-of-order timestamp is raised to 1000
    engine.insert("c", 1200);
    expect(engine.result().durationMs).toBe(200);
  });
});

describe("pause and resume", () => {
  it("is refused unless the mode allows it", () => {
    const engine = timed(30_000);
    engine.insert("a", 0);
    expect(engine.pause(100)).toMatchObject({ accepted: false, reason: "pause-not-allowed" });
  });

  it("excludes paused time from duration and speed", () => {
    const engine = new TypingEngine({ text: "abc def", mode: "words", allowPause: true });
    typeKeys(engine, keysOf("abc")); // 0..200
    expect(engine.pause(300).accepted).toBe(true);
    expect(engine.snapshot(5000)).toMatchObject({ status: "paused", elapsedMs: 300 });
    expect(engine.resume(5300).accepted).toBe(true);
    typeKeys(engine, keysOf(" def"), 5300); // 5300..5600
    const result = engine.result();
    // Active time = 300 (before pause) + 300 (5300 → 5600) = 600 ms.
    expect(result.durationMs).toBe(600);
    expect(result.wpm).toBeCloseTo(140, 10); // (7/5)/(0.6/60)
  });

  it("resumes automatically on input", () => {
    const engine = new TypingEngine({ text: "abc", mode: "words", allowPause: true });
    engine.insert("a", 0);
    engine.pause(100);
    engine.insert("b", 2100);
    expect(engine.status).toBe("running");
    engine.insert("c", 2200);
    expect(engine.result().durationMs).toBe(200);
  });

  it("refuses to pause when idle or resume when running", () => {
    const engine = new TypingEngine({ text: "abc", mode: "words", allowPause: true });
    expect(engine.pause(0)).toMatchObject({ accepted: false, reason: "not-running" });
    engine.insert("a", 0);
    expect(engine.resume(10)).toMatchObject({ accepted: false, reason: "not-paused" });
  });
});

describe("speed history", () => {
  it("samples every second: cumulative WPM, per-second raw and errors", () => {
    const engine = timed(3000);
    typeKeys(engine, longKeys(30)); // 10 keys per second, all correct
    engine.tick(3000);
    const { history, consistency } = engine.result();
    expect(history).toHaveLength(3);
    for (const sample of history) {
      // 10 keys in each second → (10/5)/(1/60) = 120 raw; cumulative net also 120.
      expect(sample.raw).toBeCloseTo(120, 10);
      expect(sample.wpm).toBeCloseTo(120, 10);
      expect(sample.errors).toBe(0);
    }
    expect(history.map((sample) => sample.second)).toEqual([1, 2, 3]);
    expect(consistency).toBe(100);
  });

  it("puts a keystroke exactly on a boundary into the next second", () => {
    const engine = timed(2000);
    engine.insert("a", 0);
    engine.insert("b", 1000);
    engine.tick(2000);
    const { history } = engine.result();
    expect(history.map((sample) => sample.raw)).toEqual([12, 12]); // 1 key each
    expect(history[0]?.wpm).toBeCloseTo(12, 10); // only "a" counted at t = 1 s
  });

  it("counts errors in the second they happened", () => {
    const engine = timed(2000);
    engine.insert("a", 0);
    engine.insert("x", 1200);
    engine.tick(2000);
    expect(engine.result().history.map((sample) => sample.errors)).toEqual([0, 1]);
  });

  it("keeps a final partial second only if it lasted at least 500 ms", () => {
    const long = new TypingEngine({ text: LONG_TEXT.slice(0, 14), mode: "words" });
    typeKeys(long, keysOf(LONG_TEXT.slice(0, 14)), 0, 200); // finishes at 2600
    const longHistory = long.result().history;
    expect(longHistory.map((sample) => sample.second)).toEqual([1, 2, 2.6]);
    // 4 keys in [2000, 2600] (2000, 2200, 2400, 2600) over 0.6 s → (4/5)/(0.6/60) = 80
    expect(longHistory.at(-1)?.raw).toBeCloseTo(80, 10);

    const short = new TypingEngine({ text: LONG_TEXT.slice(0, 12), mode: "words" });
    typeKeys(short, keysOf(LONG_TEXT.slice(0, 12)), 0, 200); // finishes at 2200
    expect(short.result().history.map((sample) => sample.second)).toEqual([1, 2]);
  });

  it("measures uneven speed as lower consistency", () => {
    const engine = timed(2000);
    typeKeys(engine, longKeys(16), 0, 50); // 16 keys in the first 800 ms
    typeKeys(engine, keysOf("d a"), 1100, 300); // continues in the second second
    engine.tick(2000);
    const { history, consistency } = engine.result();
    expect(history.map((sample) => sample.raw)).toEqual([192, 36]);
    expect(consistency).toBeLessThan(50);
  });

  it("excludes paused time from the history", () => {
    const engine = new TypingEngine({ text: "abcde", mode: "words", allowPause: true });
    typeKeys(engine, ["a", "b"], 0, 400); // 0, 400
    engine.pause(600);
    typeKeys(engine, ["c", "d", "e"], 10_600, 400); // active 600, 1000, 1400
    const { history, durationMs } = engine.result();
    expect(durationMs).toBe(1400);
    expect(history.map((sample) => sample.second)).toEqual([1]); // 400 ms remainder dropped
    expect(history[0]?.raw).toBeCloseTo(36, 10); // a, b, c in the first active second
  });
});

describe("per-key statistics", () => {
  it("records presses, errors and latency per expected character", () => {
    const engine = new TypingEngine({ text: "aba", mode: "words" });
    engine.insert("a", 0);
    engine.insert("x", 150); // expected "b"
    engine.deleteBackward(200);
    engine.insert("b", 300);
    engine.insert("a", 420);
    const { keyStats } = engine.result();
    expect(keyStats.a).toMatchObject({ presses: 2, errors: 0, totalLatencyMs: 120 });
    expect(keyStats.b).toMatchObject({ presses: 2, errors: 1, totalLatencyMs: 150 + 100 });
  });

  it("times a retyped key from the correction, not from the mistake", () => {
    const engine = new TypingEngine({ text: "abc", mode: "words" });
    engine.insert("a", 0);
    engine.insert("x", 100);
    engine.deleteBackward(900); // noticing the mistake is not the time "b" takes
    engine.insert("b", 1000);
    engine.insert("c", 1100);
    expect(engine.result().keyStats.b?.totalLatencyMs).toBe(100 + 100);
  });

  it("counts skipped characters and hesitations per key", () => {
    const engine = new TypingEngine({ text: "abc abab", mode: "words" });
    engine.insert("a", 0);
    engine.insert("b", 100);
    engine.insert(" ", 200); // where "c" was due: a wrong press of it, not also a skip
    engine.insert("a", 300);
    engine.insert(" ", 400); // a wrong "b", then "a" and "b" skipped
    const { keyStats } = engine.result();
    expect(keyStats.c).toMatchObject({ presses: 1, errors: 1 });
    expect(keyStats.c?.missed).toBeUndefined();
    expect(keyStats.b).toMatchObject({ presses: 2, errors: 1, missed: 1 });
    expect(keyStats.a?.missed).toBe(1);

    const slow = new TypingEngine({ text: "aaaaab", mode: "words" });
    [0, 100, 200, 300, 400].forEach((at) => slow.insert("a", at));
    slow.insert("b", 1400);
    const stats = slow.result().keyStats;
    expect(stats.b).toMatchObject({ hesitations: 1, timed: 1, cappedMs: 300 });
    expect(stats.a?.hesitations).toBeUndefined();
  });
});
