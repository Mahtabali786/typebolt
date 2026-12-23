import { describe, expect, it } from "vitest";

import { finishedFairly } from "./live.js";
import { rankRace } from "./ranking.js";
describe("party rules", () => {
  const run = (key: string, wpm: number, accuracy: number, cleanChars: number | null) => ({
    key,
    left: false,
    cleanChars,
    result: { wpm, accuracy, correctChars: 100, completed: true, verified: true },
  });

  it("sudden death: a clean run beats any mistake, then further before the first one", () => {
    const standings = rankRace(
      [run("fast-typo", 120, 99, 40), run("clean", 60, 100, null), run("early-typo", 90, 98, 5)],
      "sudden-death",
    );
    expect(standings.map((standing) => standing.key)).toEqual(["clean", "fast-typo", "early-typo"]);
  });

  it("sudden death: places a racer put out mid-race, who never sent a result", () => {
    const standings = rankRace(
      [
        { key: "out-late", left: false, cleanChars: 30, outAt: 9000, result: null },
        run("clean", 60, 100, null),
        { key: "out-early", left: false, cleanChars: 4, outAt: 2000, result: null },
      ],
      "sudden-death",
    );
    expect(standings).toEqual([
      { key: "clean", place: 1, outcome: "FINISHED" },
      { key: "out-late", place: 2, outcome: "DNF" },
      { key: "out-early", place: 3, outcome: "DNF" },
    ]);
  });

  it("accuracy duel: the most accurate wins, speed breaks ties", () => {
    const standings = rankRace(
      [run("fast", 120, 96, null), run("careful", 70, 100, null), run("tied", 80, 100, null)],
      "accuracy",
    );
    expect(standings.map((standing) => standing.key)).toEqual(["tied", "careful", "fast"]);
  });
});

describe("knockout", () => {
  const entry = (key: string, outAt: number | null, wpm = 60) => ({
    key,
    left: false,
    outAt,
    result:
      outAt === null
        ? { wpm, accuracy: 98, correctChars: 100, completed: true, verified: true }
        : null,
  });

  it("puts the survivor first, then the knocked out, last out highest", () => {
    const standings = rankRace(
      [entry("first-out", 1000), entry("winner", null), entry("second-out", 2000)],
      "knockout",
    );
    expect(standings.map((standing) => [standing.key, standing.place])).toEqual([
      ["winner", 1],
      ["second-out", 2],
      ["first-out", 3],
    ]);
  });
});

describe("finishedFairly", () => {
  it("counts reaching the end as finishing only with 90% of the text right", () => {
    expect(finishedFairly(100, 100)).toBe(true);
    expect(finishedFairly(90, 100)).toBe(true);
    expect(finishedFairly(89, 100)).toBe(false);
    expect(finishedFairly(0, 0)).toBe(false);
  });
});
