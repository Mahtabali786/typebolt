import { createSeededRandom, type EngineEvent } from "@typinglab/shared";
import { describe, expect, it } from "vitest";

import { reviewRhythm, RHYTHM_FLAGS } from "./tests.integrity.js";

const TEXT =
  "the quick brown fox jumps over the lazy dog and then the dog runs back to the house ".repeat(4);

/** Keystrokes for TEXT, each gap from `gap(previous, next)`. */
function typed(gap: (before: string, after: string) => number): EngineEvent[] {
  let at = 1000;
  // Plain ASCII text: one character per keystroke.
  return Array.from(TEXT, (char, index): EngineEvent => {
    if (index > 0) at += gap(TEXT[index - 1] ?? "", char);
    return { type: "insert", text: char, at };
  });
}

describe("keystroke rhythm review", () => {
  it("passes a person: some letter pairs always quick, others always slow", () => {
    const random = createSeededRandom(1);
    // Each pair has its own speed (from its letters), plus everyday wobble.
    const pace = (before: string, after: string) =>
      90 + ((before.charCodeAt(0) * 7 + after.charCodeAt(0) * 13) % 120);
    const person = typed((before, after) => pace(before, after) * (0.8 + random() * 0.4));
    expect(reviewRhythm(person)).toEqual([]);
  });

  it("catches a script with random delays: no letter-pair pattern", () => {
    const random = createSeededRandom(2);
    const bot = typed(() => 60 + random() * 160);
    expect(reviewRhythm(bot)).toContain(RHYTHM_FLAGS.NO_PATTERN);
  });

  it("catches a near-steady script", () => {
    const random = createSeededRandom(3);
    const bot = typed(() => 120 + random() * 12);
    expect(reviewRhythm(bot)).toContain(RHYTHM_FLAGS.REGULAR);
  });

  it("says nothing about a short run", () => {
    expect(reviewRhythm(typed(() => 100).slice(0, 30))).toEqual([]);
  });
});
