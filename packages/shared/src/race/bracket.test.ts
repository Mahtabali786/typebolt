import { describe, expect, it } from "vitest";

import { bracketPlaces, firstRound, nextRound, seedOrder } from "./bracket.js";

describe("tournament bracket", () => {
  it("keeps the top seeds apart until the final", () => {
    expect(seedOrder(4)).toEqual([1, 4, 2, 3]);
    expect(seedOrder(8)).toEqual([1, 8, 4, 5, 2, 7, 3, 6]);
  });

  it("gives the best seeds byes when the field isn't full", () => {
    const round = firstRound(["a", "b", "c", "d", "e"]);
    expect(round).toHaveLength(4);
    // a, b and c have no opponent: through at once. d plays e.
    expect(
      round.filter((match) => match.players.length === 1).map((match) => match.winner),
    ).toEqual(["a", "b", "c"]);
    expect(round.find((match) => match.players.length === 2)?.players).toEqual(["d", "e"]);
  });

  it("plays down to a champion and places everyone", () => {
    const one = firstRound(["a", "b", "c", "d"]).map((match) => ({
      ...match,
      winner: match.players[0] ?? null,
    }));
    const final = nextRound(one).map((match) => ({ ...match, winner: match.players[1] ?? null }));
    expect(final[0]?.players).toEqual(["a", "b"]);
    const places = bracketPlaces([one, final]);
    expect(Object.fromEntries(places)).toEqual({ b: 1, a: 2, d: 3, c: 3 });
    expect(() => nextRound(firstRound(["a", "b"]))).toThrow();
  });
});
