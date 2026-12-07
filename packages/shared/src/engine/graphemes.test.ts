import { describe, expect, it } from "vitest";

import {
  deleteLastUnit,
  graphemes,
  isPartialGrapheme,
  normalize,
  splitWords,
  tokenizeText,
} from "./graphemes.js";

describe("graphemes", () => {
  it("counts user-perceived characters, not UTF-16 code units", () => {
    expect(graphemes("abc")).toEqual(["a", "b", "c"]);
    expect(graphemes("👩‍💻!")).toEqual(["👩‍💻", "!"]); // ZWJ sequence: 5 code units, 1 character
    expect("👩‍💻".length).toBe(5);
    expect(graphemes("🇵🇰")).toHaveLength(1); // regional-indicator flag
    expect(graphemes("é")).toHaveLength(1); // base + combining accent
  });

  it("keeps Urdu letters with their diacritics", () => {
    expect(graphemes("بِسْمِ")).toEqual(["بِ", "سْ", "مِ"]);
    expect(graphemes("پاکستان")).toHaveLength(7);
  });

  it("keeps Devanagari conjuncts together", () => {
    expect(graphemes("क्षि")).toHaveLength(1);
  });
});

describe("normalize", () => {
  it("composes canonically equivalent sequences", () => {
    expect(normalize("é")).toBe("é");
    expect(normalize("é")).toBe("é");
  });
});

describe("isPartialGrapheme", () => {
  it("recognises a character still being composed", () => {
    expect(isPartialGrapheme("ب", "بِ")).toBe(true);
    expect(isPartialGrapheme("e", "é")).toBe(true); // compared in NFD
  });

  it("is false for equal, wrong or longer input", () => {
    expect(isPartialGrapheme("بِ", "بِ")).toBe(false);
    expect(isPartialGrapheme("ت", "بِ")).toBe(false);
    expect(isPartialGrapheme("a", "b")).toBe(false);
  });
});

describe("deleteLastUnit", () => {
  it("removes a trailing diacritic but keeps its base letter", () => {
    expect(deleteLastUnit("سبِ")).toBe("سب");
  });

  it("removes whole characters otherwise", () => {
    expect(deleteLastUnit("hi👩‍💻")).toBe("hi");
    expect(deleteLastUnit("café")).toBe("caf"); // NFC é is a single code point
    expect(deleteLastUnit("")).toBe("");
  });
});

describe("splitWords", () => {
  it("splits on spaces, tabs and line breaks and drops empty words", () => {
    expect(splitWords("  the  quick brown ")).toEqual(["the", "quick", "brown"]);
    expect(splitWords("a\tb\nc d")).toEqual(["a", "b", "c", "d"]);
  });

  it("keeps other spaces (e.g. non-breaking) inside words", () => {
    expect(splitWords("non breaking")).toEqual(["non breaking"]);
  });
});

describe("tokenizeText", () => {
  it("expects Enter after the last word of a line and records indentation", () => {
    const code = "if (x) {\n    run(x);\n}\n";
    expect(tokenizeText(code)).toEqual([
      { word: "if", separator: " ", indent: "" },
      { word: "(x)", separator: " ", indent: "" },
      { word: "{", separator: "\n", indent: "" },
      { word: "run(x);", separator: "\n", indent: "    " },
      { word: "}", separator: "\n", indent: "" },
    ]);
  });

  it("treats Windows line endings like Unix ones and drops leading whitespace", () => {
    expect(tokenizeText("\n  a\r\n  b")).toEqual([
      { word: "a", separator: "\n", indent: "" },
      { word: "b", separator: " ", indent: "  " },
    ]);
  });
});
