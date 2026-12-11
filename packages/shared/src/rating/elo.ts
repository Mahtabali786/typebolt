/**
 * Multiplayer Elo for ranked races (docs/RANKINGS.md §2).
 *
 * A race of N players is scored as every pair of players meeting once. For each pair:
 * the better final place wins (score 1, the other 0), an equal place is a draw (0.5 each),
 * and a placed player beats an unplaced one (did not finish, left, or an unverified run).
 * Two unplaced players don't affect each other.
 *
 *   expected(A vs B) = 1 / (1 + 10^((Rb − Ra) / 400))
 *   change(A)        = K × Σ (score − expected) / (N − 1)
 *
 * Dividing by N − 1 makes a whole race worth one game, however many players took part. K is
 * 40 for a player's first 10 rated races (provisional: ratings settle quickly), then 24.
 * Ratings never drop below 100. Beating a higher-rated opponent gains more than beating a
 * lower-rated one; losing to a lower-rated one costs more. Over the same opponents, a win,
 * a draw and a loss always rank gain > draw > loss.
 */
export const RATING = {
  initial: 1500,
  floor: 100,
  provisionalGames: 10,
  kProvisional: 40,
  kEstablished: 24,
} as const;

export interface RatedPlayer {
  key: string;
  rating: number;
  /** Rated races before this one (decides K). */
  gamesPlayed: number;
  /** Final place; equal places are draws; null = unplaced. */
  place: number | null;
}

export interface RatingChange {
  key: string;
  before: number;
  after: number;
  delta: number;
  /** Sum of actual scores and of expected scores over the pairs, for explanation. */
  score: number;
  expected: number;
}

export function expectedScore(rating: number, opponent: number): number {
  return 1 / (1 + 10 ** ((opponent - rating) / 400));
}

/** 1 = a beat b, 0.5 = draw, 0 = lost; null = the pair doesn't count (both unplaced). */
export function pairScore(a: number | null, b: number | null): number | null {
  if (a === null && b === null) return null;
  if (a === null) return 0;
  if (b === null) return 1;
  return a < b ? 1 : a > b ? 0 : 0.5;
}

export function kFactor(gamesPlayed: number): number {
  return gamesPlayed < RATING.provisionalGames ? RATING.kProvisional : RATING.kEstablished;
}

/** Rating changes for one race. Deterministic: the same inputs always give the same output. */
export function rateRace(players: readonly RatedPlayer[]): RatingChange[] {
  const opponents = players.length - 1;
  return players.map((player) => {
    let score = 0;
    let expected = 0;
    for (const other of players) {
      if (other === player) continue;
      const result = pairScore(player.place, other.place);
      if (result === null) continue;
      score += result;
      expected += expectedScore(player.rating, other.rating);
    }
    const raw = opponents > 0 ? (kFactor(player.gamesPlayed) * (score - expected)) / opponents : 0;
    const after = Math.max(RATING.floor, Math.round((player.rating + raw) * 10) / 10);
    return {
      key: player.key,
      before: player.rating,
      after,
      delta: Math.round((after - player.rating) * 10) / 10,
      score,
      expected: Math.round(expected * 1000) / 1000,
    };
  });
}

/**
 * A new season's starting rating: half way back to the start from last season's. Divisions
 * reset enough to climb again, without wiping out who is good.
 */
export function seasonStartRating(previous: number | null | undefined): number {
  if (previous === null || previous === undefined) return RATING.initial;
  return Math.round(RATING.initial + (previous - RATING.initial) / 2);
}

/** The calendar quarter (UTC) containing `at`: each ranked season's span. */
export function seasonQuarter(at: Date): { startsAt: Date; endsAt: Date } {
  const startMonth = Math.floor(at.getUTCMonth() / 3) * 3;
  return {
    startsAt: new Date(Date.UTC(at.getUTCFullYear(), startMonth, 1)),
    endsAt: new Date(Date.UTC(at.getUTCFullYear(), startMonth + 3, 1)),
  };
}

export const RATING_TIERS = [
  { name: "Bronze", min: 0 },
  { name: "Silver", min: 1200 },
  { name: "Gold", min: 1400 },
  { name: "Platinum", min: 1600 },
  { name: "Diamond", min: 1800 },
  { name: "Master", min: 2000 },
] as const;
export type RatingTier = (typeof RATING_TIERS)[number]["name"];

/** The tier is derived from the rating, never stored. */
export function ratingTier(rating: number): RatingTier {
  let tier: RatingTier = "Bronze";
  for (const entry of RATING_TIERS) if (rating >= entry.min) tier = entry.name;
  return tier;
}

/** A rating's tier, the next one up and how far along the way there it is (0–1). */
export function tierProgress(rating: number): {
  tier: RatingTier;
  next: { name: RatingTier; min: number } | null;
  share: number;
} {
  const tier = ratingTier(rating);
  const index = RATING_TIERS.findIndex((entry) => entry.name === tier);
  const current = RATING_TIERS[index];
  const next = RATING_TIERS[index + 1] ?? null;
  if (!current || !next) return { tier, next: null, share: 1 };
  return {
    tier,
    next: { name: next.name, min: next.min },
    share: Math.min(1, Math.max(0, (rating - current.min) / (next.min - current.min))),
  };
}
