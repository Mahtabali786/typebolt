import { describe, expect, it } from "vitest";

import { LANGUAGE_CODES, LANGUAGES } from "../constants/typing.js";
import {
  ENGLISH_ALTERNATING_EXTRA,
  ENGLISH_DIFFICULT,
  ENGLISH_LONG,
} from "../content/english-extra.js";
import { CODE_LANGUAGES, CODE_SNIPPETS, ENGLISH_PARAGRAPHS } from "../content/passages.js";
import { URDU_COMMON, URDU_PARAGRAPHS } from "../content/urdu.js";
import { ENGLISH_200, WORD_LISTS } from "../content/words.js";
import { TypingEngine } from "../engine/engine.js";
import { tokenizeText } from "../engine/graphemes.js";
import { keysOf, typeKeys } from "../engine/test-support.js";
import { createSeededRandom } from "../random.js";
import { ALTERNATING_WORDS, buildTest, textDirection } from "./build.js";
import { alternatesHands, handFor } from "./hands.js";
import { applyModifiers } from "./modifiers.js";
import {
  CHALLENGES,
  DEFAULT_TEST_SETUP,
  MODE_RULES,
  normalizeSetup,
  TEST_SETUP_MODES,
  testSetupSchema,
  unavailableReason,
  WORD_SETS,
  type TestSetup,
} from "./setup.js";

const setup = (overrides: Partial<TestSetup>): TestSetup => ({
  ...DEFAULT_TEST_SETUP,
  ...overrides,
});
const wordsOf = (text: string) => tokenizeText(text).map((token) => token.word);

describe("content", () => {
  it("has no duplicate or empty entries", () => {
    for (const list of [
      ENGLISH_200,
      ENGLISH_DIFFICULT,
      ENGLISH_LONG,
      ENGLISH_ALTERNATING_EXTRA,
      URDU_COMMON,
    ]) {
      expect(new Set(list).size).toBe(list.length);
      expect(list.every((word) => word.length > 0 && !/\s/.test(word))).toBe(true);
    }
  });

  it("long words have at least 10 letters", () => {
    expect(ENGLISH_LONG.every((word) => word.length >= 10)).toBe(true);
  });

  it("Urdu words use Arabic script only", () => {
    expect(URDU_COMMON.every((word) => /^[\p{Script=Arabic}‌]+$/u.test(word))).toBe(true);
  });

  it("every language has a word list and paragraphs", () => {
    expect(Object.keys(WORD_LISTS).sort()).toEqual([...LANGUAGE_CODES].sort());
    expect(LANGUAGE_CODES).toHaveLength(60);
    for (const language of LANGUAGE_CODES) {
      const words = WORD_LISTS[language];
      expect(words.length, language).toBeGreaterThanOrEqual(80);
      expect(new Set(words).size, language).toBe(words.length);
      expect(
        words.every((word) => word.length > 0 && !/\s/.test(word)),
        language,
      ).toBe(true);
    }
    expect(ENGLISH_PARAGRAPHS.length).toBeGreaterThanOrEqual(10);
    expect(URDU_PARAGRAPHS.length).toBeGreaterThanOrEqual(5);
    for (const language of CODE_LANGUAGES)
      expect(CODE_SNIPPETS[language].length).toBeGreaterThan(2);
  });
});

describe("typing languages", () => {
  it("builds word tests and paragraphs in every language, in its direction", () => {
    for (const language of LANGUAGE_CODES) {
      const words = buildTest(setup({ mode: "words", wordCount: 25, language }), 7);
      expect(words.engine.text.split(" "), language).toHaveLength(25);
      expect(words.display.direction, language).toBe(LANGUAGES[language].direction);
      const paragraph = buildTest(setup({ mode: "paragraph", language }), 7);
      expect(paragraph.engine.text.length, language).toBeGreaterThan(50);
      // The same seed gives the same text.
      expect(buildTest(setup({ mode: "paragraph", language }), 7).engine.text).toBe(
        paragraph.engine.text,
      );
    }
  });

  it("capitalises and punctuates as each language writes", () => {
    const random = createSeededRandom(3);
    const turkish = applyModifiers(
      ["iyi", "ve", "bir", "gün"],
      { punctuation: true, capitalization: false, numbers: false, language: "tr" },
      random,
    );
    expect(turkish[0]).toMatch(/^İyi/);
    const hindi = applyModifiers(
      ["और", "के", "का", "की", "है", "में", "से", "को", "पर", "यह", "था", "थी", "थे"],
      { punctuation: true, capitalization: true, numbers: false, language: "hi" },
      createSeededRandom(5),
    );
    expect(hindi.at(-1)).toMatch(/[।?!]$/);
    const chinese = applyModifiers(
      ["我们", "你们", "他们", "时间", "今天"],
      { punctuation: true, capitalization: false, numbers: false, language: "zh" },
      createSeededRandom(5),
    );
    expect(chinese.at(-1)).toMatch(/[。？！]$/);
  });
});

describe("hands", () => {
  it("maps QWERTY keys to hands", () => {
    expect(handFor("f")).toBe("left");
    expect(handFor("J")).toBe("right");
    expect(handFor("é")).toBeNull();
  });

  it("detects strictly alternating words", () => {
    expect(alternatesHands("rich")).toBe(true); // L R L R
    expect(alternatesHands("problem")).toBe(true);
    expect(alternatesHands("visa")).toBe(false); // s, a: both left
    expect(alternatesHands("test")).toBe(false); // t, e: both left
    expect(alternatesHands("go")).toBe(false); // too short
  });

  it("offers a varied alternating pool in which every word alternates", () => {
    expect(ALTERNATING_WORDS.length).toBeGreaterThanOrEqual(40);
    expect(ALTERNATING_WORDS.every(alternatesHands)).toBe(true);
  });
});

describe("modifiers", () => {
  const words = Array.from(
    { length: 400 },
    (_, index) => ENGLISH_200[index % ENGLISH_200.length] ?? "a",
  );
  const run = (options: Partial<Parameters<typeof applyModifiers>[1]>) =>
    applyModifiers(
      words,
      { punctuation: false, capitalization: false, numbers: false, language: "en", ...options },
      createSeededRandom(5),
    );

  it("leaves words untouched when no modifier is on", () => {
    expect(run({})).toEqual(words);
  });

  it("punctuation builds capitalised sentences that end properly", () => {
    const text = run({ punctuation: true }).join(" ");
    expect(text).toMatch(/^[A-Z]/);
    expect(text).toMatch(/[.?!]$/);
    expect(text).toMatch(/[.?!] [A-Z]/);
    expect(text).toContain(",");
  });

  it("numbers replace roughly 15% of words", () => {
    const share = run({ numbers: true }).filter((word) => /^\d+$/.test(word)).length / words.length;
    expect(share).toBeGreaterThan(0.08);
    expect(share).toBeLessThan(0.25);
  });

  it("capitalisation capitalises some words", () => {
    const capitalised = run({ capitalization: true }).filter((word) => /^[A-Z]/.test(word)).length;
    expect(capitalised / words.length).toBeGreaterThan(0.1);
  });

  it("uses Urdu punctuation for Urdu and ignores capitalisation", () => {
    const urdu = applyModifiers(
      Array.from({ length: 200 }, (_, index) => URDU_COMMON[index % URDU_COMMON.length] ?? ""),
      { punctuation: true, capitalization: true, numbers: false, language: "ur" },
      createSeededRandom(3),
    ).join(" ");
    expect(urdu).toMatch(/[۔؟!]$/);
    expect(urdu).toContain("،");
    expect(urdu).not.toMatch(/[.,]/);
  });
});

describe("buildTest", () => {
  it("is deterministic for a seed", () => {
    const config = setup({ mode: "words", punctuation: true, numbers: true });
    expect(buildTest(config, 42).engine.text).toBe(buildTest(config, 42).engine.text);
    expect(buildTest(config, 42).engine.text).not.toBe(buildTest(config, 43).engine.text);
  });

  it("time mode: configured duration and an endless supply of text", () => {
    const built = buildTest(setup({ mode: "time", seconds: 180 }), 1);
    expect(built.engine).toMatchObject({ mode: "time", durationMs: 180_000 });
    expect(wordsOf(built.engine.text)).toHaveLength(80);
    expect(wordsOf(built.moreText?.() ?? "")).toHaveLength(40);
  });

  it("accepts custom durations within limits", () => {
    expect(testSetupSchema.safeParse({ seconds: 45 }).success).toBe(true);
    expect(testSetupSchema.safeParse({ seconds: 3 }).success).toBe(false);
    expect(testSetupSchema.safeParse({ seconds: 3601 }).success).toBe(false);
  });

  it("words mode: exactly the requested number of words", () => {
    const built = buildTest(setup({ mode: "words", wordCount: 37 }), 9);
    expect(wordsOf(built.engine.text)).toHaveLength(37);
    expect(built.engine.mode).toBe("words");
    expect(built.moreText).toBeUndefined();
  });

  it("difficulty mixes in difficult words", () => {
    const share = (difficulty: TestSetup["difficulty"]) => {
      const words = wordsOf(
        buildTest(setup({ mode: "words", wordCount: 400, difficulty }), 7).engine.text,
      );
      return (
        words.filter((word) => (ENGLISH_DIFFICULT as readonly string[]).includes(word)).length /
        words.length
      );
    };
    expect(share("easy")).toBe(0);
    expect(share("medium")).toBeGreaterThan(0.15);
    expect(share("hard")).toBeGreaterThan(share("medium"));
  });

  it("long-word challenge uses only words of 10+ letters", () => {
    const words = wordsOf(
      buildTest(setup({ mode: "words", wordSet: "long", wordCount: 100 }), 2).engine.text,
    );
    expect(words.every((word) => word.length >= 10)).toBe(true);
  });

  it("alternating-hand challenge uses only alternating words", () => {
    const words = wordsOf(
      buildTest(setup({ mode: "words", wordSet: "alternating", wordCount: 100 }), 2).engine.text,
    );
    expect(words.every(alternatesHands)).toBe(true);
  });

  it("numpad: numbers and operators, one per line, typed with Enter", () => {
    const built = buildTest(setup({ mode: "time", wordSet: "numpad" }), 4);
    const tokens = tokenizeText(built.engine.text);
    expect(tokens.every((token) => /^[\d.+\-*/]+$/.test(token.word))).toBe(true);
    expect(tokens.slice(0, -1).every((token) => token.separator === "\n")).toBe(true);
    expect(built.display.layout).toBe("numpad");
    expect(built.moreText?.().startsWith("\n")).toBe(true);
  });

  it("paragraph mode returns real punctuated paragraphs of the chosen length", () => {
    const short = buildTest(setup({ mode: "paragraph", paragraphLength: "short" }), 1).engine.text;
    const long = buildTest(setup({ mode: "paragraph", paragraphLength: "long" }), 1).engine.text;
    expect(long.length).toBeGreaterThan(short.length * 2);
    expect(short).toMatch(/[.!?]$/);
    expect(buildTest(setup({ mode: "paragraph", language: "ur" }), 1).display.direction).toBe(
      "rtl",
    );
  });

  it("code mode keeps line structure: Enter at line ends", () => {
    const built = buildTest(setup({ mode: "code", codeLanguage: "python" }), 3);
    expect(built.display.layout).toBe("code");
    expect(tokenizeText(built.engine.text).some((token) => token.separator === "\n")).toBe(true);
  });

  it("custom mode uses the text as given and detects its direction", () => {
    expect(buildTest(setup({ mode: "custom", customText: "  hello world " }), 1).engine.text).toBe(
      "hello world",
    );
    expect(buildTest(setup({ mode: "custom", customText: "سلام دنیا" }), 1).display.direction).toBe(
      "rtl",
    );
    expect(textDirection("hello سلام")).toBe("ltr");
  });

  it("maps challenges to engine rules and display rules", () => {
    expect(buildTest(setup({ challenge: "no-backspace" }), 1).engine.allowBackspace).toBe(false);
    expect(buildTest(setup({ challenge: "reverse" }), 1).engine.reverseWords).toBe(true);
    expect(buildTest(setup({ challenge: "blind" }), 1).display.blind).toBe(true);
    const memory = buildTest(setup({ mode: "words", wordCount: 10, challenge: "memory" }), 1);
    expect(memory.display.memory).toBe(true);
    expect(memory.display.memoryPreviewMs).toBe(5000); // 2 s + 10 × 0.3 s
    expect(buildTest(setup({ stopOnError: true }), 1).engine.stopOnError).toBe(true);
  });

  it("the no-backspace rule holds when the built test is played", () => {
    const built = buildTest(
      setup({ mode: "custom", customText: "abc", challenge: "no-backspace" }),
      1,
    );
    const engine = new TypingEngine(built.engine);
    engine.insert("x", 0);
    expect(engine.deleteBackward(100).accepted).toBe(false);
  });

  it("a reverse test is playable end to end", () => {
    const built = buildTest(
      setup({ mode: "custom", customText: "cat dog", challenge: "reverse" }),
      1,
    );
    const engine = new TypingEngine(built.engine);
    typeKeys(engine, keysOf("tac god"));
    expect(engine.result().accuracy).toBe(100);
  });
});

describe("lowercase", () => {
  const textOf = (overrides: Partial<TestSetup>, seed = 7) =>
    buildTest(setup(overrides), seed).engine.text;

  it("writes the same text in small letters and keeps its punctuation", () => {
    for (const test of [
      { mode: "paragraph" },
      { mode: "words", wordCount: 60, punctuation: true, numbers: true },
      { mode: "words", wordCount: 60, language: "de" },
      { mode: "custom", customText: "Dear Ms Khan, call NASA at 9 AM." },
    ] satisfies Partial<TestSetup>[]) {
      const usual = textOf(test);
      expect(usual).toMatch(/[A-Z]/);
      expect(textOf({ ...test, lowercase: true })).toBe(usual.toLowerCase());
    }
  });

  it("applies to the words a timed test adds later", () => {
    const built = buildTest(setup({ mode: "time", punctuation: true, lowercase: true }), 3);
    const more = Array.from({ length: 5 }, () => built.moreText?.() ?? "").join("");
    expect(more).toMatch(/[.,]/);
    expect(more).not.toMatch(/[A-Z]/);
  });

  it("follows the language's letters", () => {
    const customText = "İstanbul IRMAK";
    expect(textOf({ mode: "custom", customText, language: "tr", lowercase: true })).toBe(
      "istanbul ırmak",
    );
    expect(textOf({ mode: "custom", customText, lowercase: true })).toBe("istanbul irmak");
  });

  it("is off for code and scripts without capitals, and wins over capitals", () => {
    expect(unavailableReason(setup({ mode: "code" }), "lowercase")).toMatch(/code/);
    expect(unavailableReason(setup({ language: "ur" }), "lowercase")).toMatch(/capital/);
    expect(unavailableReason(setup({ mode: "custom", language: "ur" }), "lowercase")).toBeNull();
    expect(normalizeSetup(setup({ lowercase: true, capitalization: true }))).toMatchObject({
      lowercase: true,
      capitalization: false,
    });
  });
});

describe("option availability", () => {
  it("documents a rule for every mode, word set and challenge", () => {
    for (const key of [...TEST_SETUP_MODES, ...WORD_SETS, ...CHALLENGES]) {
      expect(MODE_RULES[key].length).toBeGreaterThan(10);
    }
  });

  it("explains unavailable combinations", () => {
    expect(unavailableReason(setup({ mode: "time" }), "memory")).toMatch(/fixed text/);
    expect(unavailableReason(setup({ mode: "words", wordCount: 100 }), "memory")).toMatch(/50/);
    expect(unavailableReason(setup({ language: "ur" }), "capitalization")).toMatch(/capital/);
    expect(unavailableReason(setup({ mode: "code" }), "reverse")).not.toBeNull();
    expect(unavailableReason(setup({ mode: "paragraph" }), "numpad")).not.toBeNull();
    expect(unavailableReason(setup({ mode: "words", wordCount: 25 }), "memory")).toBeNull();
  });

  it("normalises an impossible stored setup into a playable one", () => {
    const fixed = normalizeSetup(
      setup({
        mode: "code",
        wordSet: "numpad",
        punctuation: true,
        challenge: "reverse",
        language: "ur",
        capitalization: true,
      }),
    );
    expect(fixed).toMatchObject({
      wordSet: "common",
      punctuation: false,
      capitalization: false,
      challenge: "standard",
    });
  });
});
