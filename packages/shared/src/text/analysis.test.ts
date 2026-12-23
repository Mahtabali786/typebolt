import { describe, expect, it } from "vitest";

import { TypingEngine } from "../engine/engine.js";
import { BS, keysOf, typeKeys } from "../engine/test-support.js";
import { classifyWordError, configKeyFor } from "./analysis.js";
import { DEFAULT_TEST_SETUP, type TestSetup } from "./setup.js";

const setup = (overrides: Partial<TestSetup>): TestSetup => ({
  ...DEFAULT_TEST_SETUP,
  ...overrides,
});

describe("classifyWordError", () => {
  it.each([
    ["the", "The", "capitalization"],
    ["the", "teh", "transposition"],
    ["cat", "cot", "substitution"],
    ["their", "thir", "omission"],
    ["word", "", "omission"],
    ["the", "thee", "insertion"],
    ["quick", "qiuk", "mixed"],
  ] as const)("%s → %s is %s", (expected, typed, kind) => {
    expect(classifyWordError(expected, typed).kind).toBe(kind);
  });

  it("lists substituted character pairs", () => {
    expect(classifyWordError("brown", "bruwm").substitutions).toEqual([
      ["o", "u"],
      ["n", "m"],
    ]);
  });

  it("compares by visible characters, like the engine", () => {
    // One Urdu character with a different diacritic is one substitution, not two.
    expect(classifyWordError("بِس", "بَس")).toEqual({
      kind: "substitution",
      substitutions: [["بِ", "بَ"]],
    });
  });
});

describe("configKeyFor", () => {
  it("distinguishes everything that affects difficulty", () => {
    const base = configKeyFor(setup({ mode: "time", seconds: 30 }));
    expect(base).toBe("time:30:en:common:easy:p0n0c0:standard:s0");
    for (const change of [
      { seconds: 60 },
      { punctuation: true },
      { difficulty: "hard" as const },
      { challenge: "blind" as const },
      { stopOnError: true },
      { language: "ur" as const },
    ]) {
      expect(configKeyFor(setup({ mode: "time", seconds: 30, ...change }))).not.toBe(base);
    }
  });

  it("keeps lowercase records apart only where the text really differs", () => {
    const key = (overrides: Partial<TestSetup>) => configKeyFor(setup(overrides));
    expect(key({ lowercase: true })).toBe(key({}));
    for (const test of [
      { mode: "paragraph" as const },
      { punctuation: true },
      { language: "de" as const },
    ])
      expect(key({ ...test, lowercase: true })).toBe(`${String(key(test))}:lower`);
  });

  it("ignores settings that do not apply to the mode", () => {
    expect(configKeyFor(setup({ mode: "code", codeLanguage: "go", punctuation: true }))).toBe(
      configKeyFor(setup({ mode: "code", codeLanguage: "go" })),
    );
  });

  it("returns null for custom text, which is not comparable", () => {
    expect(configKeyFor(setup({ mode: "custom", customText: "hello" }))).toBeNull();
  });
});

describe("engine analysis output", () => {
  it("records letter pairs within words, not across separators or corrections", () => {
    const engine = new TypingEngine({ text: "the cat", mode: "words" });
    typeKeys(engine, [...keysOf("th"), "x", BS, ...keysOf("e cat")]);
    const { bigramStats } = engine.result();
    expect(Object.keys(bigramStats).sort()).toEqual(["ca", "at", "th", "he"].sort());
    // "he": first try was "x" (wrong); after the backspace the pair sequence restarts, so the
    // corrected "e" is not counted as a second "he".
    expect(bigramStats.he).toMatchObject({ presses: 1, errors: 1 });
    expect(bigramStats.th).toEqual({ presses: 1, errors: 0, totalLatencyMs: 100 });
  });

  it("lists the words left wrong", () => {
    const engine = new TypingEngine({ text: "the quick fox", mode: "words" });
    typeKeys(engine, keysOf("teh quick fx "));
    expect(engine.result().mistakes).toEqual([
      { wordIndex: 0, expected: "the", typed: "teh" },
      { wordIndex: 2, expected: "fox", typed: "fx" },
    ]);
  });
});
