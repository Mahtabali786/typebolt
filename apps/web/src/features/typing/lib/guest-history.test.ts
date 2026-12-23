import {
  buildTest,
  DEFAULT_TEST_SETUP,
  MAX_GUEST_TESTS,
  normalizeSetup,
  TypingEngine,
} from "@typinglab/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  forgetGuestTests,
  guestKeys,
  guestTimeline,
  keepGuestTest,
  readGuestTests,
} from "./guest-history";

const setup = normalizeSetup({ ...DEFAULT_TEST_SETUP, mode: "words", wordCount: 10 });

/** A finished ten-word test; the first letter is mistyped when asked. */
function finish(seed: number, typo = false) {
  const engine = new TypingEngine(buildTest(setup, seed).engine);
  let at = 0;
  for (let index = 0; engine.status !== "finished"; index++) {
    const { words, cursor } = engine.snapshot(at);
    const word = words[cursor.word];
    if (!word) break;
    engine.insert(typo && index === 0 ? "#" : (word.chars[cursor.char]?.char ?? " "), at);
    at += 100;
  }
  return { setup, seed, events: engine.events, result: engine.result() };
}

describe("a visitor's kept tests", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    });
  });

  it("keeps the latest ones, and only as many as an account takes", () => {
    for (let seed = 1; seed <= MAX_GUEST_TESTS + 3; seed++) keepGuestTest(finish(seed));
    const tests = readGuestTests();
    expect(tests).toHaveLength(MAX_GUEST_TESTS);
    expect(tests[0]?.seed).toBe(4);
    expect(tests.at(-1)?.seed).toBe(MAX_GUEST_TESTS + 3);
  });

  it("adds up keys and speed", () => {
    keepGuestTest(finish(1, true));
    keepGuestTest(finish(1));
    const tests = readGuestTests();
    const keys = guestKeys(tests);
    expect(keys.reduce((sum, key) => sum + key.errors, 0)).toBeGreaterThan(0);
    expect(keys.every((key) => key.accuracy >= 0 && key.accuracy <= 100)).toBe(true);
    const { timeline, tests: points } = guestTimeline(tests);
    expect(points).toHaveLength(2);
    expect(timeline.reduce((sum, day) => sum + day.tests, 0)).toBe(2);
  });

  it("forgets only the tests that were moved", () => {
    keepGuestTest(finish(1));
    const moved = new Set(readGuestTests().map((test) => test.id));
    keepGuestTest(finish(2));
    forgetGuestTests(moved);
    expect(readGuestTests().map((test) => test.seed)).toEqual([2]);
  });

  it("survives damaged storage", () => {
    localStorage.setItem("typinglab:guest-tests", "{not json");
    expect(readGuestTests()).toEqual([]);
    localStorage.setItem("typinglab:guest-tests", '[{"id":"x"},null]');
    expect(readGuestTests()).toEqual([]);
  });
});
