import { describe, expect, it } from "vitest";

import { TypingEngine } from "./engine.js";
import { BS, keysOf, typeKeys } from "./test-support.js";

const words = (text: string) => new TypingEngine({ text, mode: "words" });
const KASRA = "ِ";
const FATHA = "َ";
const SUKUN = "ْ";

describe("Urdu and Arabic-script input", () => {
  it("joins diacritics typed as separate keystrokes into one character", () => {
    const engine = words("بِسْمِ");
    typeKeys(engine, ["ب", KASRA, "س", SUKUN, "م", KASRA]);
    const result = engine.result();
    expect(result.correctChars).toBe(3); // three visible characters
    expect(result.keystrokes).toBe(6); // six key presses
    expect(result.accuracy).toBe(100);
    expect(result.wordsCompleted).toBe(1);
  });

  it("shows a base letter awaiting its diacritic as pending, not wrong", () => {
    const engine = words("بِس");
    engine.insert("ب", 0);
    const view = engine.snapshot(0);
    expect(view.words[0]?.chars[0]?.state).toBe("pending");
    expect(engine.counts()).toMatchObject({ correctChars: 0, incorrectChars: 0 });
    expect(view.live.errors).toBe(0);
  });

  it("does not finish on a final letter that still awaits its diacritic", () => {
    const engine = words("سبِ");
    typeKeys(engine, ["س", "ب"]);
    expect(engine.status).toBe("running");
    engine.insert(KASRA, 300);
    expect(engine.status).toBe("finished");
  });

  it("flags a wrong diacritic and lets backspace remove only the diacritic", () => {
    const engine = words("بِس");
    typeKeys(engine, ["ب", FATHA]);
    expect(engine.snapshot(100).words[0]?.chars[0]?.state).toBe("incorrect");
    engine.deleteBackward(200); // removes the fatha, keeps the beh
    expect(engine.snapshot(200).words[0]?.chars[0]?.state).toBe("pending");
    typeKeys(engine, [KASRA, "س"], 300);
    const result = engine.result();
    expect(result.correctChars).toBe(2);
    expect(result.errors).toBe(1);
    expect(result.backspaces).toBe(1);
  });

  it("counts moving on without the diacritic as a mistake (found by the randomised test)", () => {
    const engine = words("بِس");
    typeKeys(engine, ["ب", "س"]); // kasra skipped
    expect(engine.result()).toMatchObject({ incorrectChars: 1, correctChars: 1, errors: 1 });

    const strict = new TypingEngine({ text: "بِس", mode: "words", stopOnError: true });
    typeKeys(strict, ["ب", "س", KASRA, "س"]); // "س" refused until the kasra is typed
    expect(strict.result()).toMatchObject({ incorrectChars: 0, correctChars: 2, errors: 1 });
  });

  it("scores right-to-left multi-word text", () => {
    const text = "پاکستان زندہ باد";
    const engine = words(text);
    typeKeys(engine, keysOf(text));
    expect(engine.result()).toMatchObject({ accuracy: 100, wordsCompleted: 3, correctChars: 16 });
  });

  it("distinguishes Arabic-script punctuation from Latin punctuation", () => {
    const engine = words("ہاں، ٹھیک");
    typeKeys(engine, keysOf("ہاں, ٹھیک"));
    expect(engine.result().incorrectChars).toBe(1);
  });
});

describe("combining sequences and normalisation", () => {
  it("accepts a decomposed accent as the precomposed target", () => {
    const engine = words("café");
    typeKeys(engine, ["c", "a", "f", "e", "́"]);
    expect(engine.result()).toMatchObject({ accuracy: 100, correctChars: 4, keystrokes: 5 });
  });

  it("normalises decomposed target text", () => {
    const engine = words("café");
    engine.insert("café", 0);
    expect(engine.result()).toMatchObject({ correctChars: 4, accuracy: 100 });
  });

  it("builds a Devanagari conjunct from its parts", () => {
    const engine = words("क्षि");
    typeKeys(engine, ["क", "्", "ष", "ि"]);
    expect(engine.result()).toMatchObject({ correctChars: 1, keystrokes: 4, accuracy: 100 });
  });
});

describe("emoji and astral characters", () => {
  it("treats an emoji ZWJ sequence as one character", () => {
    const engine = words("hi 👩‍💻");
    typeKeys(engine, ["h", "i", " ", "👩‍💻"]);
    expect(engine.result()).toMatchObject({ correctChars: 4, keystrokes: 4, accuracy: 100 });
  });

  it("deletes a whole emoji with one backspace", () => {
    const engine = words("ok 🇵🇰 yes");
    typeKeys(engine, ["o", "k", " ", "🇵🇰", BS]);
    expect(engine.snapshot(500).cursor).toEqual({ word: 1, char: 0 });
  });
});

describe("IME commits", () => {
  it("scores multi-character commits character by character", () => {
    const engine = words("你好 世界");
    engine.insert("你好", 0);
    engine.insert(" ", 400);
    engine.insert("世介", 900); // one wrong character in the commit
    const result = engine.result();
    expect(result.keystrokes).toBe(5);
    expect(result.correctChars).toBe(4); // 你 好 sep 世
    expect(result.incorrectChars).toBe(1);
    expect(result.durationMs).toBe(900);
  });

  it("handles a whole committed word followed by space, as mobile keyboards send it", () => {
    const engine = words("quick brown");
    engine.insert("quick ", 0);
    engine.insert("brown", 800);
    expect(engine.result()).toMatchObject({ accuracy: 100, wordsCompleted: 2 });
  });
});
