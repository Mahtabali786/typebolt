import { describe, expect, it } from "vitest";

import { TypingEngine } from "./engine.js";
import { BS, keysOf, typeKeys } from "./test-support.js";

describe("line breaks (code and numpad)", () => {
  const code = "if (x) {\n  go();\n}";

  it("requires Enter at a line end and skips indentation", () => {
    const engine = new TypingEngine({ text: code, mode: "words" });
    // "if" ␣ "(x)" ␣ "{" ⏎ (indent skipped) "go();" ⏎ "}"
    typeKeys(engine, [...keysOf("if (x) {"), "\n", ...keysOf("go();"), "\n", "}"]);
    const result = engine.result();
    expect(result.accuracy).toBe(100);
    // 2 + 1 + 3 + 1 + 1 + 1 (Enter) + 5 + 1 (Enter) + 1 = 16 correct characters
    expect(result.correctChars).toBe(16);
    expect(result.wordsCompleted).toBe(5);
  });

  it("counts space where Enter was expected as a wrong separator", () => {
    const engine = new TypingEngine({ text: "a {\nb", mode: "words" });
    typeKeys(engine, keysOf("a { b"));
    const result = engine.result();
    expect(result.errors).toBe(1);
    expect(result.incorrectChars).toBe(1); // the wrong separator
    expect(result.correctChars).toBe(4); // a, ␣, {, b
  });

  it("refuses the wrong separator under stop-on-error", () => {
    const engine = new TypingEngine({ text: "1\n2", mode: "words", stopOnError: true });
    typeKeys(engine, ["1", " ", "\n", "2"]);
    expect(engine.result()).toMatchObject({ errors: 1, incorrectChars: 0, correctChars: 3 });
  });

  it("exposes separators and indentation for display", () => {
    const engine = new TypingEngine({ text: code, mode: "words" });
    const view = engine.snapshot(0).words;
    expect(view.map((word) => word.separator)).toEqual([" ", " ", "\n", "\n", " "]);
    expect(view[3]?.indent).toBe("  ");
  });

  it("continues appended text on the same line", () => {
    const engine = new TypingEngine({ text: "a\n", mode: "time", durationMs: 10_000 });
    engine.appendText("b c");
    expect(engine.snapshot(0).words.map((word) => word.separator)).toEqual([" ", " ", " "]);
  });

  it("starts a new line when appended text begins with a line break", () => {
    const engine = new TypingEngine({ text: "1\n2", mode: "time", durationMs: 10_000 });
    engine.appendText("\n3\n4");
    expect(engine.snapshot(0).words.map((word) => word.separator)).toEqual(["\n", "\n", "\n", " "]);
  });
});

describe("reverse typing", () => {
  it("expects each word's characters last-first", () => {
    const engine = new TypingEngine({ text: "cat dog", mode: "words", reverseWords: true });
    typeKeys(engine, keysOf("tac god"));
    expect(engine.result()).toMatchObject({ accuracy: 100, wordsCompleted: 2 });
  });

  it("marks forward typing as wrong", () => {
    const engine = new TypingEngine({ text: "cat", mode: "words", reverseWords: true });
    typeKeys(engine, keysOf("cat"));
    expect(engine.result().incorrectChars).toBe(2); // c≠t, t≠c; the middle "a" matches
  });

  it("reports characters in typing order", () => {
    const engine = new TypingEngine({ text: "cat", mode: "words", reverseWords: true });
    expect(engine.snapshot(0).words[0]?.chars.map((char) => char.char)).toEqual(["t", "a", "c"]);
  });
});

describe("no-backspace challenge", () => {
  it("is enforced by the engine: deletes are rejected and mistakes stay", () => {
    const engine = new TypingEngine({ text: "cat", mode: "words", allowBackspace: false });
    typeKeys(engine, ["c", "x", BS, "t"]);
    const result = engine.result();
    expect(result.backspaces).toBe(0);
    expect(result.incorrectChars).toBe(1);
    expect(engine.events.some((event) => event.type === "deleteBackward")).toBe(false);
  });
});

describe("correct words (races)", () => {
  it("doesn't move past a wrong word until it is fixed", () => {
    const engine = new TypingEngine({ text: "the cat", mode: "words", correctWords: true });
    typeKeys(engine, [...keysOf("thw"), " "]);
    // Still on the first word: the space was a mistake that didn't advance.
    expect(engine.snapshot(0).cursor.word).toBe(0);
    typeKeys(engine, [BS, "e", " "]);
    expect(engine.snapshot(0).cursor.word).toBe(1);
  });

  it("ends only once the last word is right", () => {
    const engine = new TypingEngine({ text: "the cat", mode: "words", correctWords: true });
    typeKeys(engine, [...keysOf("the cax")]);
    expect(engine.status).not.toBe("finished");
    typeKeys(engine, [" "]); // a separator doesn't end a wrong last word either
    expect(engine.status).not.toBe("finished");
    typeKeys(engine, [BS, "t"]);
    expect(engine.status).toBe("finished");
    expect(engine.result().wpm).toBeGreaterThan(0);
  });

  it("is off without backspace, where a wrong word could never be fixed", () => {
    const engine = new TypingEngine({
      text: "the cat",
      mode: "words",
      correctWords: true,
      allowBackspace: false,
    });
    typeKeys(engine, [...keysOf("thw cax")]);
    expect(engine.status).toBe("finished");
  });
});
