import { describe, expect, it } from "vitest";

import { livePositions, typedCharCount } from "./live.js";
import { rankRace, type RaceEntry } from "./ranking.js";
import { canTransition, InvalidTransitionError, RACE_STATES, transition } from "./state.js";

describe("race state machine", () => {
  it("allows the happy path", () => {
    let state = transition("WAITING", "READY");
    state = transition(state, "COUNTDOWN");
    state = transition(state, "IN_PROGRESS");
    expect(transition(state, "FINISHED")).toBe("FINISHED");
  });

  it("rejects skipping states and leaving final states", () => {
    expect(() => transition("WAITING", "IN_PROGRESS")).toThrow(InvalidTransitionError);
    expect(() => transition("IN_PROGRESS", "WAITING")).toThrow(InvalidTransitionError);
    for (const to of RACE_STATES) {
      expect(canTransition("FINISHED", to)).toBe(false);
      expect(canTransition("CANCELLED", to)).toBe(false);
    }
  });

  it("can cancel from every live state", () => {
    for (const from of ["WAITING", "READY", "COUNTDOWN", "IN_PROGRESS"] as const) {
      expect(canTransition(from, "CANCELLED")).toBe(true);
    }
  });
});

describe("rankRace", () => {
  const entry = (key: string, result: RaceEntry["result"], left = false): RaceEntry => ({
    key,
    result,
    left,
  });
  const done = (wpm: number, accuracy = 95) => ({
    wpm,
    accuracy,
    correctChars: 100,
    completed: true,
    verified: true,
  });

  it("ranks completed runs by speed, then partial runs, then the rest", () => {
    const standings = rankRace([
      entry("slow", done(40)),
      entry("partial", {
        wpm: 90,
        accuracy: 99,
        correctChars: 60,
        completed: false,
        verified: true,
      }),
      entry("fast", done(70)),
      entry("flagged", { ...done(150), verified: false }),
      entry("quit", done(80), true),
      entry("silent", null),
    ]);
    expect(standings).toEqual([
      { key: "fast", place: 1, outcome: "FINISHED" },
      { key: "slow", place: 2, outcome: "FINISHED" },
      { key: "partial", place: 3, outcome: "DNF" },
      { key: "flagged", place: null, outcome: "DNF" },
      { key: "quit", place: null, outcome: "LEFT" },
      { key: "silent", place: null, outcome: "DNF" },
    ]);
  });

  it("breaks speed ties on accuracy", () => {
    const standings = rankRace([entry("a", done(60, 90)), entry("b", done(60, 97))]);
    expect(standings.map((standing) => standing.key)).toEqual(["b", "a"]);
  });
});

describe("live race helpers", () => {
  it("orders finished players by finish time, then the rest by progress and speed", () => {
    const positions = livePositions([
      { key: "slow", progress: 0.4, wpm: 40, finishedAt: null },
      { key: "late", progress: 1, wpm: 90, finishedAt: 2000 },
      { key: "first", progress: 1, wpm: 70, finishedAt: 1500 },
      { key: "fast", progress: 0.4, wpm: 60, finishedAt: null },
    ]);
    expect([...positions.entries()]).toEqual([
      ["first", 1],
      ["late", 2],
      ["fast", 3],
      ["slow", 4],
    ]);
  });

  it("counts typed characters with word separators", () => {
    const word = (length: number, extra = 0) => ({
      chars: [
        ...Array.from({ length }, () => ({ state: "correct" })),
        ...Array.from({ length: extra }, () => ({ state: "extra" })),
      ],
    });
    expect(
      typedCharCount({ words: [word(3), word(4), word(2)], cursor: { word: 2, char: 1 } } as never),
    ).toBe(3 + 1 + 4 + 1 + 1);
    // Letters typed past a word's end don't move the typist on.
    expect(
      typedCharCount({ words: [word(3), word(4, 9)], cursor: { word: 1, char: 13 } } as never),
    ).toBe(3 + 1 + 4);
  });
});

describe("ties", () => {
  it("gives identical results the same place", () => {
    const result = { wpm: 80, accuracy: 98, correctChars: 100, completed: true, verified: true };
    const standings = rankRace([
      { key: "a", result, left: false },
      { key: "b", result: { ...result }, left: false },
      { key: "c", result: { ...result, wpm: 70 }, left: false },
    ]);
    expect(standings.map((standing) => standing.place)).toEqual([1, 1, 3]);
  });
});
