import { describe, expect, it } from "vitest";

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

  it("accuracy duel: the most accurate wins, speed breaks ties", () => {
    const standings = rankRace(
      [run("fast", 120, 96, null), run("careful", 70, 100, null), run("tied", 80, 100, null)],
      "accuracy",
    );
    expect(standings.map((standing) => standing.key)).toEqual(["tied", "careful", "fast"]);
  });
});
