import { describe, expect, it } from "vitest";

import { describeCriteria, formatDuration, paragraphs } from "./format";

describe("academy formatting", () => {
  it("formats durations", () => {
    expect(formatDuration(45)).toBe("45 seconds");
    expect(formatDuration(60)).toBe("1 minute");
    expect(formatDuration(300)).toBe("5 minutes");
    expect(formatDuration(90)).toBe("1 minute 30 s");
  });

  it("describes only the configured criteria", () => {
    expect(
      describeCriteria({
        durationSeconds: 300,
        minWpm: 30,
        speedBasis: "NET",
        minAccuracy: null,
        maxErrors: 5,
        errorMode: "KEYSTROKES",
        requireCompletion: true,
      }),
    ).toEqual([
      "At least 30 wpm net (correct characters only)",
      "No more than 5 wrong keystrokes, corrected or not",
      "The whole passage typed before time runs out",
    ]);
  });

  it("splits instructions into paragraphs", () => {
    expect(paragraphs("One.\n\nTwo\nlines.\n \nThree.")).toEqual(["One.", "Two\nlines.", "Three."]);
  });
});
