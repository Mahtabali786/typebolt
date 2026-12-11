/**
 * Single-elimination brackets for the weekly tournament, without I/O. Players are seeded
 * (1 = best); the first round pairs 1 with the last seed, 2 with the second last, and so
 * on, so the best two can only meet in the final. Missing players are byes: the seed they
 * would have met goes through without racing.
 */
export interface BracketMatch {
  /** Player keys (user ids), better seed first; one player is a bye. */
  players: string[];
  /** Who went through; null while the match is still to be decided. */
  winner: string | null;
  /** The match's race room, once it was opened. */
  code: string | null;
}

/** Seed numbers in bracket order: 1 v N, then the matches below it, top half first. */
export function seedOrder(size: number): number[] {
  let order = [1];
  while (order.length < size) {
    const next = order.length * 2 + 1;
    order = order.flatMap((seed) => [seed, next - seed]);
  }
  return order;
}

/** The first round for players in seed order (best first). */
export function firstRound(seeded: readonly string[]): BracketMatch[] {
  if (seeded.length < 2) return [];
  let size = 2;
  while (size < seeded.length) size *= 2;
  const order = seedOrder(size);
  const matches: BracketMatch[] = [];
  for (let index = 0; index < order.length; index += 2) {
    const players = [order[index], order[index + 1]]
      .map((seed) => (seed === undefined ? undefined : seeded[seed - 1]))
      .filter((player): player is string => player !== undefined);
    matches.push({
      players,
      winner: players.length === 1 ? (players[0] ?? null) : null,
      code: null,
    });
  }
  return matches;
}

/** The next round from a decided one: winners of neighbouring matches meet. */
export function nextRound(previous: readonly BracketMatch[]): BracketMatch[] {
  const winners = previous.map((match) => match.winner);
  if (winners.some((winner) => winner === null)) {
    throw new Error("The round isn't decided yet");
  }
  const matches: BracketMatch[] = [];
  for (let index = 0; index < winners.length; index += 2) {
    const players = [winners[index], winners[index + 1]].filter(
      (player): player is string => typeof player === "string",
    );
    matches.push({
      players,
      winner: players.length === 1 ? (players[0] ?? null) : null,
      code: null,
    });
  }
  return matches;
}

/** Final places once the bracket is done: 1 and 2 from the final, then by round reached. */
export function bracketPlaces(rounds: readonly (readonly BracketMatch[])[]): Map<string, number> {
  const places = new Map<string, number>();
  const total = rounds.length;
  rounds.forEach((round, index) => {
    for (const match of round) {
      for (const player of match.players) {
        if (match.winner === null || player === match.winner) continue;
        // Lost in round `index` of `total`: shares the place below everyone who got further.
        places.set(player, 2 ** (total - index - 1) + 1);
      }
    }
  });
  const champion = rounds.at(-1)?.[0]?.winner;
  if (champion) places.set(champion, 1);
  return places;
}
