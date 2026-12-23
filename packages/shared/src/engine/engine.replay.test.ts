import { describe, expect, it } from "vitest";

import { createSeededRandom } from "../random.js";
import { scoreEvents, TypingEngine } from "./engine.js";
import { graphemes } from "./graphemes.js";
import { BS, keysOf, typeKeys } from "./test-support.js";
import type { EngineConfig } from "./types.js";

describe("scoreEvents (server re-scoring)", () => {
  it("reproduces a live words-mode session exactly", () => {
    const config: EngineConfig = { text: "the quick brown fox", mode: "words" };
    const live = new TypingEngine(config);
    typeKeys(live, [
      ...keysOf("teh"),
      BS,
      BS,
      ...keysOf("he quikc"),
      BS,
      BS,
      ...keysOf("ck brown fox"),
    ]);
    expect(scoreEvents(config, live.events)).toEqual(live.result());
  });

  it("closes a replayed time-mode session at its duration", () => {
    const config: EngineConfig = { text: "abcd abcd abcd abcd", mode: "time", durationMs: 2000 };
    const live = new TypingEngine(config);
    typeKeys(live, keysOf("abcd ab"), 0, 150);
    live.tick(5000);
    expect(scoreEvents(config, live.events)).toEqual(live.result());
  });

  it("replays pauses and appended text", () => {
    const config: EngineConfig = { text: "ab", mode: "words", allowPause: true };
    const live = new TypingEngine(config);
    live.appendText("cd");
    live.insert("a", 0);
    live.pause(100);
    live.insert("b", 5000); // auto-resume is recorded too
    live.insert(" ", 5100);
    live.insert("cd", 5200);
    expect(scoreEvents(config, live.events)).toEqual(live.result());
  });

  it("returns null for a log that never finishes", () => {
    const config: EngineConfig = { text: "abc", mode: "words" };
    expect(scoreEvents(config, [{ type: "insert", text: "a", at: 0 }])).toBeNull();
  });

  it("does not trust event order or timestamps: time cannot run backwards on replay", () => {
    const config: EngineConfig = { text: "ab", mode: "words" };
    const result = scoreEvents(config, [
      { type: "insert", text: "a", at: 1000 },
      { type: "insert", text: "b", at: 0 },
    ]);
    expect(result?.durationMs).toBe(0);
  });
});

describe("randomised sessions", () => {
  const TEXT = "the quick brown fox jumps over the lazy dog, پاکستان بِسْمِ 4:30!";
  const alphabet = [...new Set(graphemes(TEXT.replaceAll(" ", "")))];

  /** A plausible messy session: mostly right, with typos, backspaces, word deletes and early spaces. */
  function randomSession(seed: number, config: EngineConfig): TypingEngine {
    const random = createSeededRandom(seed);
    const engine = new TypingEngine(config);
    const target = graphemes(TEXT);
    let at = 0;
    let cursor = 0;
    for (let step = 0; step < 400 && engine.status !== "finished"; step++) {
      at += 20 + Math.floor(random() * 250);
      const roll = random();
      if (roll < 0.08) engine.deleteBackward(at);
      else if (roll < 0.1) engine.deleteWordBackward(at);
      else if (roll < 0.13) engine.insert(" ", at);
      else if (roll < 0.25)
        engine.insert(alphabet[Math.floor(random() * alphabet.length)] ?? "x", at);
      else engine.insert(target[cursor++ % target.length] ?? " ", at);
      if (config.mode === "time") engine.tick(at);
    }
    if (config.mode === "time") engine.tick(Number.MAX_SAFE_INTEGER);
    return engine;
  }

  const configs: EngineConfig[] = [
    { text: TEXT, mode: "words" },
    { text: TEXT, mode: "words", stopOnError: true },
    { text: TEXT, mode: "time", durationMs: 15_000 },
    { text: TEXT, mode: "words", allowReturnToPreviousWord: false },
  ];

  it("replay always matches the live result and invariants hold", () => {
    let checked = 0;
    for (const config of configs) {
      for (let seed = 1; seed <= 60; seed++) {
        const live = randomSession(seed, config);
        if (live.status !== "finished") continue;
        const result = live.result();
        checked++;

        expect(scoreEvents(config, live.events)).toEqual(result);

        expect(result.accuracy).toBeGreaterThanOrEqual(0);
        expect(result.accuracy).toBeLessThanOrEqual(100);
        expect(result.errors).toBe(result.keystrokes - result.correctKeystrokes);
        // Every correct character on screen was typed at some point.
        expect(result.correctChars).toBeLessThanOrEqual(result.keystrokes);
        expect(result.wpm).toBeLessThanOrEqual(result.rawWpm + 1e-9);
        expect(result.consistency).toBeGreaterThanOrEqual(0);
        expect(result.consistency).toBeLessThanOrEqual(100);
        expect(result.history.every((sample) => sample.raw >= 0 && sample.wpm >= 0)).toBe(true);
        const expectedSamples =
          Math.floor(result.durationMs / 1000) + (result.durationMs % 1000 >= 500 ? 1 : 0);
        expect(result.history).toHaveLength(expectedSamples);
        if (config.stopOnError) expect(result.incorrectChars + result.extraChars).toBe(0);
        if (config.mode === "time" && result.durationMs !== 15_000) {
          // Only possible when the typist ran out of text.
          expect(live.snapshot(0).cursor.word).toBe(live.snapshot(0).words.length - 1);
        }
      }
    }
    expect(checked).toBeGreaterThan(150);
    // 240 full sessions: seconds of work, so a busy machine must not time it out.
  }, 20_000);
});
