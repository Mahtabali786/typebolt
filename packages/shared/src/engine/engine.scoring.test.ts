import { describe, expect, it } from "vitest";

import { TypingEngine } from "./engine.js";
import { BS, BS_WORD, keysOf, typeKeys } from "./test-support.js";

const words = (text: string, extra: Partial<ConstructorParameters<typeof TypingEngine>[0]> = {}) =>
  new TypingEngine({ text, mode: "words", ...extra });

describe("perfect typing", () => {
  it("scores exact WPM, raw WPM and accuracy", () => {
    const engine = words("the cat");
    typeKeys(engine, keysOf("the cat")); // 7 keys at 0,100,…,600 ms
    expect(engine.status).toBe("finished");
    const result = engine.result();

    // Clock starts at the first key: 600 ms. Correct = 3 + separator + 3 = 7.
    // WPM = (7 / 5) / (0.6 s / 60) = 1.4 / 0.01 = 140.
    expect(result.durationMs).toBe(600);
    expect(result.correctChars).toBe(7);
    expect(result.wpm).toBeCloseTo(140, 10);
    expect(result.rawWpm).toBeCloseTo(140, 10);
    expect(result.cpm).toBeCloseTo(700, 10);
    expect(result.accuracy).toBe(100);
    expect(result.errors).toBe(0);
    expect(result.wordsCompleted).toBe(2);
    expect(result).toMatchObject({ incorrectChars: 0, extraChars: 0, missedChars: 0 });
  });
});

describe("speed counts correct words only", () => {
  it("scores 0 wpm when every word has a typo, though most letters are right", () => {
    const engine = words("the cat sat");
    typeKeys(engine, keysOf("thx cxt sxt"));
    const result = engine.result();
    expect(result.wpm).toBe(0);
    // 6 right letters of 11 keys: the 3 typos and the 2 spaces ending wrong words miss.
    expect(result.correctKeystrokes).toBe(6);
    expect(result.accuracy).toBeCloseTo((100 * 6) / 11, 10);
  });

  it("scores 0 wpm for random mashing, whatever letters match by chance", () => {
    const engine = words("the cat sat");
    typeKeys(engine, keysOf("tqe cxx sbt"));
    expect(engine.result().wpm).toBe(0);
  });

  it("counts the word in progress while it has no mistake (time mode ending mid-word)", () => {
    const engine = new TypingEngine({ text: "the cat", mode: "time", durationMs: 60_000 });
    typeKeys(engine, keysOf("the ca"));
    engine.tick(60_000);
    // "the" + space + "ca" = 6 characters in a minute → 1.2 wpm.
    expect(engine.result().wpm).toBeCloseTo(1.2, 10);
  });
});

describe("all wrong", () => {
  it("scores 0 WPM when every letter is wrong, spaces between the words included", () => {
    const engine = words("the cat sat");
    typeKeys(engine, keysOf("xyz qwe rty"));
    const result = engine.result();
    expect(result.correctChars).toBe(0);
    expect(result.wpm).toBe(0);
    expect(result.incorrectChars).toBe(9);
    // No key was right: not the letters, nor the spaces that ended wrong words.
    expect(result.accuracy).toBe(0);
  });

  it("counts the space after a word only when the word was typed exactly", () => {
    const engine = words("the cat sat");
    typeKeys(engine, keysOf("the cxt sat"));
    // "the" 3 + its space 1 + "cxt" 2 (no space credit) + "sat" 3.
    expect(engine.result().correctChars).toBe(9);
  });
});

describe("corrected and uncorrected mistakes", () => {
  it("corrected mistakes lower accuracy and raw speed share, not net characters", () => {
    const engine = words("cat");
    typeKeys(engine, ["c", "x", BS, "a", "t"]); // finishes at 400 ms
    const result = engine.result();

    // Keystrokes: c ✓, x ✗, a ✓, t ✓ → 4 keystrokes, 3 correct.
    expect(result.keystrokes).toBe(4);
    expect(result.correctKeystrokes).toBe(3);
    expect(result.errors).toBe(1);
    expect(result.accuracy).toBe(75);
    expect(result.backspaces).toBe(1);
    // Final state "cat" is fully correct: 3 correct characters, no incorrect ones.
    expect(result.correctChars).toBe(3);
    expect(result.incorrectChars).toBe(0);
    // WPM = (3/5) / (0.4/60) = 90; raw = (4/5) / (0.4/60) = 120.
    expect(result.wpm).toBeCloseTo(90, 10);
    expect(result.rawWpm).toBeCloseTo(120, 10);
    expect(result.wordsCompleted).toBe(1);
  });

  it("uncorrected mistakes are excluded from net WPM and counted as incorrect", () => {
    const engine = words("cat dog");
    typeKeys(engine, keysOf("cxt dog")); // finishes at 600 ms
    const result = engine.result();

    // "cxt": c,t correct, x incorrect; its separator earns nothing (the word was wrong);
    // "dog" 3 correct.
    expect(result.correctChars).toBe(5);
    expect(result.incorrectChars).toBe(1);
    expect(result.keystrokes).toBe(7);
    // c, t, d, o, g: the "x" is wrong, and so is the space that ends the wrong word.
    expect(result.correctKeystrokes).toBe(5);
    expect(result.accuracy).toBeCloseTo((100 * 5) / 7, 10);
    // Speed counts correct words only: "dog" (3) → (3/5)/(0.6/60) = 60.
    expect(result.wpm).toBeCloseTo(60, 10);
    expect(result.rawWpm).toBeCloseTo(140, 10); // (7/5)/(0.6/60)
    expect(result.wordsCompleted).toBe(1);
  });
});

describe("extra and missed characters", () => {
  it("counts characters typed beyond a word as extra (and as keystroke errors)", () => {
    const engine = words("cat dog");
    typeKeys(engine, keysOf("cats dog"));
    const result = engine.result();
    expect(result.extraChars).toBe(1);
    // "cat" 3 (its space earns nothing: "cats" isn't the word) + "dog" 3.
    expect(result.correctChars).toBe(6);
    expect(result.keystrokes).toBe(8);
    // The extra "s", and the space ending the wrong word.
    expect(result.errors).toBe(2);
    expect(result.wordsCompleted).toBe(1);
  });

  it("counts untyped letters of a word skipped with space as missed", () => {
    const engine = words("cat dog bird");
    typeKeys(engine, keysOf("c dog bird"));
    const result = engine.result();
    // "c" + "dog" + sep + "bird" = 1 + 3 + 1 + 4 = 9 correct (no space credit after the
    // unfinished "c"); "at" missed.
    expect(result.correctChars).toBe(9);
    expect(result.missedChars).toBe(2);
    // The early space was a wrong keystroke (an "a" was expected).
    expect(result.keystrokes).toBe(10);
    expect(result.errors).toBe(1);
    expect(result.wordsCompleted).toBe(2);
  });
});

describe("spaces", () => {
  it("ignores a space before anything is typed in a word (no keystroke, clock not started)", () => {
    const engine = words("a b");
    expect(engine.insert(" ", 0)).toMatchObject({ accepted: false, reason: "empty" });
    expect(engine.status).toBe("idle");
    engine.insert("a", 100);
    expect(engine.insert(" ", 200).accepted).toBe(true);
    expect(engine.insert(" ", 300)).toMatchObject({ accepted: false, reason: "empty" });
    engine.insert("b", 400);
    expect(engine.result()).toMatchObject({ keystrokes: 3, durationMs: 300, errors: 0 });
  });

  it("finishes when space is typed on the last word", () => {
    const engine = words("go now");
    typeKeys(engine, keysOf("go no "));
    expect(engine.status).toBe("finished");
    expect(engine.result().missedChars).toBe(1);
  });
});

describe("capitalisation, digits, punctuation and symbols", () => {
  it("treats every character literally", () => {
    const text = "It's 4:30, ok? #1 50% (yes) @home";
    const engine = words(text);
    typeKeys(engine, keysOf(text));
    expect(engine.result()).toMatchObject({ accuracy: 100, incorrectChars: 0 });
  });

  it("counts wrong case and look-alike punctuation as errors", () => {
    const engine = words("Hello, world.");
    typeKeys(engine, keysOf("hello; world."));
    const result = engine.result();
    expect(result.incorrectChars).toBe(2); // "h" for "H", ";" for ","
    // Those two keys, and the space ending the wrong word.
    expect(result.errors).toBe(3);
  });
});

describe("completion", () => {
  it("ends words mode when the last word reaches its length, even if wrong", () => {
    const engine = words("ab");
    typeKeys(engine, ["a", "x"]);
    expect(engine.status).toBe("finished");
    expect(engine.result()).toMatchObject({ incorrectChars: 1, wordsCompleted: 0 });
  });

  it("rejects input after finishing", () => {
    const engine = words("a");
    engine.insert("a", 0);
    expect(engine.insert("b", 100)).toMatchObject({ accepted: false, reason: "finished" });
  });

  it("refuses to produce a result before finishing", () => {
    const engine = words("abc");
    engine.insert("a", 0);
    expect(() => engine.result()).toThrow(/not finished/);
  });
});

describe("backspace rules", () => {
  it("re-enters the previous word only if it is incorrect", () => {
    const wrong = words("cat dog");
    typeKeys(wrong, keysOf("cxt "));
    expect(wrong.deleteBackward(1000).accepted).toBe(true);
    expect(wrong.snapshot(1000).cursor).toEqual({ word: 0, char: 3 });

    const right = words("cat dog");
    typeKeys(right, keysOf("cat "));
    expect(right.deleteBackward(1000)).toMatchObject({
      accepted: false,
      reason: "nothing-to-delete",
    });
  });

  it("can be disabled entirely (no-backspace challenge)", () => {
    const engine = words("cat", { allowBackspace: false });
    engine.insert("x", 0);
    expect(engine.deleteBackward(100)).toMatchObject({
      accepted: false,
      reason: "backspace-disabled",
    });
  });

  it("can forbid returning to previous words", () => {
    const engine = words("cat dog", { allowReturnToPreviousWord: false });
    typeKeys(engine, keysOf("cxt "));
    expect(engine.deleteBackward(1000).accepted).toBe(false);
  });

  it("clears the word with Ctrl+Backspace and steps back when already empty", () => {
    const engine = words("cat dog");
    typeKeys(engine, [...keysOf("cxt do"), BS_WORD]);
    expect(engine.snapshot(1000).cursor).toEqual({ word: 1, char: 0 });
    engine.deleteWordBackward(1100);
    expect(engine.snapshot(1100).cursor).toEqual({ word: 0, char: 0 });
  });

  it("rejects deleting before anything is typed", () => {
    expect(words("cat").deleteBackward(0)).toMatchObject({
      accepted: false,
      reason: "nothing-to-delete",
    });
  });
});

describe("stop on error", () => {
  it("records wrong keys as errors without advancing", () => {
    const engine = words("cat", { stopOnError: true });
    typeKeys(engine, ["c", "x", "a", "t"]);
    const result = engine.result();
    expect(result).toMatchObject({ keystrokes: 4, errors: 1, incorrectChars: 0, correctChars: 3 });
    expect(result.accuracy).toBe(75);
  });

  it("does not let an early space skip a word", () => {
    const engine = words("ab cd", { stopOnError: true });
    typeKeys(engine, keysOf("a b cd")); // the first space is rejected
    const result = engine.result();
    expect(result.missedChars).toBe(0);
    expect(result.errors).toBe(1);
    expect(result.wordsCompleted).toBe(2);
  });
});

describe("snapshot", () => {
  it("reports per-character states, extras, misses and the cursor", () => {
    const engine = words("cat dog bird");
    typeKeys(engine, keysOf("cxts d "));
    const view = engine.snapshot(1000);
    expect(view.words[0]?.chars.map((char) => char.state)).toEqual([
      "correct",
      "incorrect",
      "correct",
      "extra",
    ]);
    expect(view.words[0]?.chars[3]?.char).toBe("s");
    expect(view.words[1]?.chars.map((char) => char.state)).toEqual(["correct", "missed", "missed"]);
    expect(view.words[2]?.chars.every((char) => char.state === "untyped")).toBe(true);
    expect(view.cursor).toEqual({ word: 2, char: 0 });
    expect(view.status).toBe("running");
  });

  it("exposes live stats while typing", () => {
    const engine = words("aaaa aaaa aaaa");
    typeKeys(engine, keysOf("aaaa a")); // 6 keys over 500 ms
    const live = engine.snapshot(500).live;
    // correct = 4 + sep + 1 = 6 → (6/5)/(0.5/60) = 144
    expect(live.wpm).toBeCloseTo(144, 10);
    expect(live.accuracy).toBe(100);
  });
});

describe("snapshots", () => {
  it("reuse unchanged words and rebuild only the ones typing changed", () => {
    const engine = words("one two three four");
    typeKeys(engine, keysOf("on"));
    const first = engine.snapshot(1000);
    const again = engine.snapshot(1100);
    // Nothing typed between them: every word is the same object.
    again.words.forEach((word, index) => {
      expect(word).toBe(first.words[index]);
    });

    typeKeys(engine, keysOf("e "), 200);
    const next = engine.snapshot(1300);
    expect(next.words[0]).not.toBe(first.words[0]); // typed and committed
    expect(next.words[0]?.committed).toBe(true);
    expect(next.words[2]).toBe(first.words[2]); // untouched
    expect(next.words[3]).toBe(first.words[3]);
  });

  it("keep live accuracy in step with the keystrokes", () => {
    const engine = words("cat dog");
    typeKeys(engine, ["c", "x", BS, "a", "t"]);
    expect(engine.snapshot(1000).live.accuracy).toBe(75);
    expect(engine.snapshot(1000).live.errors).toBe(1);
  });
});
