import { describe, expect, it } from "vitest";

import { TypingEngine } from "./engine.js";
import { wpmImpact } from "./impact.js";
import type { EngineConfig, TypingResult } from "./types.js";

/** Types keys ("<" deletes, "^" deletes the word), each `ms` after the last (default 100). */
function type(
  text: string,
  keys: readonly (string | [key: string, ms: number])[],
  config: Partial<EngineConfig> = {},
): TypingResult {
  const engine = new TypingEngine({ text, mode: "words", ...config });
  let at = -100;
  for (const entry of keys) {
    const [key, ms] = typeof entry === "string" ? [entry, 100] : entry;
    at += ms;
    if (key === "<") engine.deleteBackward(at);
    else if (key === "^") engine.deleteWordBackward(at);
    else engine.insert(key, at);
  }
  return engine.result();
}
const split = (text: string) => Array.from(text);
const impactOf = (result: TypingResult) => {
  const impact = wpmImpact(result.keyStats, result);
  if (!impact) throw new Error("not measured");
  return impact;
};

const TEXT = "abcd efgh abcd";

describe("the cost of each key", () => {
  it("is nothing for clean, even typing", () => {
    const impact = impactOf(type(TEXT, [...split(TEXT)]));
    expect(impact).toMatchObject({ recoverableWpm: 0, keys: [] });
    expect(impact.potentialWpm).toBe(impact.currentWpm);
  });

  it("counts the wrong press, noticing it, deleting, and the letters typed again", () => {
    // "x" for "b", then "c" typed on before noticing after 400 ms.
    const result = type(TEXT, ["a", "x", "c", ["<", 400], "<", ...split("bcd efgh abcd")]);
    // x, c, both deletes; the second "b" and "c" are the ones that count.
    expect(result.keyStats.b).toMatchObject({ wrong: 1, wrongMs: 100 + 100 + 400 + 100, slow: 0 });
    expect(result.keyStats.c?.wrongMs).toBeUndefined();
    // Exactly the speed of the same text without the mistake.
    expect(impactOf(result).potentialWpm).toBeCloseTo(type(TEXT, [...split(TEXT)]).wpm, 6);
  });

  it("gives going back past the mistake to the mistake, and a needless delete to no key", () => {
    const back = type(TEXT, ["a", "b", "x", "<", "<", ...split("bcd efgh abcd")]);
    expect(back.keyStats.c?.wrongMs).toBe(100 + 100 + 100 + 100);
    expect(back.keyStats.b?.wrongMs).toBeUndefined();
    const needless = type(TEXT, ["a", "b", "<", ...split("bcd efgh abcd")]);
    expect(impactOf(needless).keys).toEqual([]);
  });

  it("counts characters, not time, for a word left wrong", () => {
    const result = type(TEXT, [...split("abxd efgh abcd")]);
    expect(result.keyStats.c).toMatchObject({ wrong: 1, lostChars: 5 });
    expect(result.keyStats.c?.wrongMs).toBeUndefined();
    // Ending the word is not space's mistake.
    expect(result.keyStats[" "]).toMatchObject({ errors: 0 });
    expect(impactOf(result).potentialWpm).toBeCloseTo(type(TEXT, [...split(TEXT)]).wpm, 6);
  });

  it("blames a letter too many on the space that was due", () => {
    const result = type(TEXT, [...split("abcdd"), "<", ...split(" efgh abcd")]);
    expect(result.keyStats[" "]).toMatchObject({ wrong: 1, wrongMs: 200 });
  });

  it("follows a correction back into the word before", () => {
    const result = type(TEXT, [...split("abxd "), "^", ...split(TEXT)]);
    expect(result.keyStats.c?.wrongMs).toBe(100 * 5); // the first key took no time
    expect(result.keyStats.c?.lostChars).toBeUndefined();
  });

  it("counts a refused key when the test stops on errors", () => {
    const result = type(TEXT, ["a", "x", "x", ...split("bcd efgh abcd")], { stopOnError: true });
    expect(result.keyStats.b).toMatchObject({ wrong: 2, wrongMs: 200 });
  });

  it("counts only the time over a usual press as slow, one long stop capped", () => {
    const slow = type(TEXT, [...split("abcd ef"), ["g", 220], ...split("h ab"), ["c", 9000], "d"]);
    expect(slow.keyStats.g).toMatchObject({ slow: 1, slowMs: 120 });
    expect(slow.keyStats.c).toMatchObject({ slow: 1, slowMs: 200 });
    expect(slow.keyStats.h?.slow).toBe(0);
  });

  it("never counts a press as both wrong and slow", () => {
    const text = "abcd efgh abcd efgh";
    const wrong = type(text, [
      ...split("ab"),
      ["x", 900],
      "<",
      ["c", 260],
      ...split("d efgh abcd efgh"),
    ]);
    // The slow wrong press, its delete, and finding the place again are all the mistake's.
    expect(wrong.keyStats.c).toMatchObject({ wrong: 1, slow: 0, wrongMs: 900 + 100 + 160 });
    expect(wrong.keyStats.c?.slowMs).toBeUndefined();
  });

  it("compares the first letter of a word with other first letters", () => {
    const words = "ab cd ab cd ab cd ab cd ab cd";
    const keys = split(words).map((char, index): [string, number] => [
      char,
      index > 0 && words[index - 1] === " " ? 200 : 100,
    ]);
    expect(impactOf(type(words, keys)).keys).toEqual([]);
  });
});

describe("wpmImpact", () => {
  it("adds up: the keys' shares make the whole, costliest first", () => {
    const stats = {
      a: {
        presses: 9,
        errors: 2,
        totalLatencyMs: 0,
        slow: 1,
        wrong: 2,
        wrongMs: 3000,
        slowMs: 500,
      },
      A: { presses: 1, errors: 1, totalLatencyMs: 0, slow: 0, wrong: 1, lostChars: 6 },
      b: { presses: 9, errors: 0, totalLatencyMs: 0, slow: 4, slowMs: 6000 },
      c: { presses: 9, errors: 0, totalLatencyMs: 0, slow: 0 },
    };
    const impact = wpmImpact(stats, { wpm: 60, durationMs: 60_000 });
    expect(impact?.keys.map((key) => key.key)).toEqual(["b", "a"]);
    // 300 characters and 6 lost, in a minute less 9.5 seconds.
    expect(impact?.potentialWpm).toBeCloseTo((306 / 5) * (60 / 50.5), 6);
    const a = impact?.keys[1];
    expect(a?.wrong).toBe(3);
    expect(a?.totalWpm).toBeCloseTo((a?.wrongWpm ?? 0) + (a?.slowWpm ?? 0), 10);
  });

  it("is null for results saved before costs were measured", () => {
    const stats = { a: { presses: 5, errors: 1, totalLatencyMs: 500 } };
    expect(wpmImpact(stats, { wpm: 50, durationMs: 60_000 })).toBeNull();
  });
});
