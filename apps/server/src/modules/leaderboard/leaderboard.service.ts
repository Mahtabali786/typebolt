import {
  ratingTier,
  type LeaderboardPeriod,
  type PersonalRanking,
  type RaceBoard,
  type RaceBoardQuery,
  type RatingBoard,
  type RatingBoardQuery,
  type SpeedBoard,
  type SpeedBoardQuery,
} from "@typinglab/shared";

import type { AuthContext } from "../../types/auth.js";
import { TtlCache } from "../../utils/cache.js";
import { HttpError } from "../../utils/http-error.js";
import { friendIds } from "../social/social.repository.js";
import {
  leaderboardRepository,
  type RaceRow,
  type RatingRow,
  type SpeedRow,
} from "./leaderboard.repository.js";

/**
 * Leaderboards. A board's full ranking is computed by one query and cached for a minute
 * (`rankings`), then paged in memory. Every page of a board, the viewer's own rank and the
 * friends view (the global ranking filtered to friends, ranks recounted) come from the same
 * snapshot, so they never contradict each other. Boards are at most a minute stale.
 */
const rankings = new TtlCache(60_000);

interface Snapshot<R> {
  rows: R[];
  computedAt: Date;
}

function snapshot<R>(key: string, load: () => Promise<R[]>): Promise<Snapshot<R>> {
  return rankings.get(key, async () => ({ rows: await load(), computedAt: new Date() }));
}

/** Start of the period in UTC: today, this ISO week (Monday) or this month. */
export function periodStart(period: LeaderboardPeriod, now: Date): Date | null {
  if (period === "all") return null;
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  if (period === "week") start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
  if (period === "month") start.setUTCDate(1);
  return start;
}

interface Paged<R> {
  page: { row: R; rank: number }[];
  me: { row: R; rank: number } | null;
  total: number;
}

async function paginate<R extends { user_id: string }>(
  rows: R[],
  query: { page: number; pageSize: number; scope: "global" | "friends" },
  auth: AuthContext | undefined,
): Promise<Paged<R>> {
  let ranked = rows;
  if (query.scope === "friends") {
    if (!auth) throw new HttpError("UNAUTHORIZED", "Sign in to see your friends' rankings");
    const circle = new Set([...(await friendIds(auth.userId)), auth.userId]);
    ranked = rows.filter((row) => circle.has(row.user_id));
  }
  const start = (query.page - 1) * query.pageSize;
  const page = ranked
    .slice(start, start + query.pageSize)
    .map((row, index) => ({ row, rank: start + index + 1 }));
  const mine = auth ? ranked.findIndex((row) => row.user_id === auth.userId) : -1;
  const own = mine >= 0 ? ranked[mine] : undefined;
  const me = own ? { row: own, rank: mine + 1 } : null;
  return { page, me, total: ranked.length };
}

/** Display details for the users on a page (and the viewer). */
async function decorate<R extends { user_id: string }, E>(paged: Paged<R>, build: (row: R) => E) {
  const ids = [...paged.page.map((entry) => entry.row.user_id)];
  if (paged.me) ids.push(paged.me.row.user_id);
  const players = new Map(
    (await leaderboardRepository.players(ids)).map((user) => [user.id, user]),
  );
  const entry = ({ row, rank }: { row: R; rank: number }) => {
    const user = players.get(row.user_id);
    return {
      rank,
      username: user?.username ?? "",
      displayName: user?.profile?.displayName ?? user?.username ?? "",
      avatarUrl: user?.profile?.avatarUrl ?? null,
      countryCode: user?.profile?.countryCode ?? null,
      ...build(row),
    };
  };
  return {
    entries: paged.page.map(entry),
    me: paged.me ? entry(paged.me) : null,
  };
}

const round1 = (value: number) => Math.round(value * 10) / 10;

export async function speedBoard(
  query: SpeedBoardQuery,
  auth: AuthContext | undefined,
  now = new Date(),
): Promise<SpeedBoard> {
  const from = periodStart(query.period, now);
  const mode = query.mode === "time" ? "TIME" : "WORDS";
  const key = `speed:${query.period}:${from?.toISOString() ?? ""}:${mode}:${String(query.length)}:${query.language}`;
  const { rows, computedAt } = await snapshot<SpeedRow>(key, () =>
    leaderboardRepository.speedRanking({
      from,
      mode,
      length: query.length,
      language: query.language,
    }),
  );
  const paged = await paginate(rows, query, auth);
  const { entries, me } = await decorate(paged, (row) => ({
    wpm: round1(row.wpm),
    accuracy: round1(row.accuracy),
    achievedAt: row.achieved_at.toISOString(),
  }));
  return {
    entries,
    me,
    total: paged.total,
    page: query.page,
    pageSize: query.pageSize,
    from: from?.toISOString() ?? null,
    computedAt: computedAt.toISOString(),
  };
}

export async function raceBoard(
  query: RaceBoardQuery,
  auth: AuthContext | undefined,
  now = new Date(),
): Promise<RaceBoard> {
  const from = periodStart(query.period, now);
  const type = query.type === "all" ? null : query.type;
  const key = `races:${query.period}:${from?.toISOString() ?? ""}:${type ?? "all"}:${query.language}`;
  const { rows, computedAt } = await snapshot<RaceRow>(key, () =>
    leaderboardRepository.raceRanking({ from, type, language: query.language }),
  );
  const paged = await paginate(rows, query, auth);
  const { entries, me } = await decorate(paged, (row) => ({
    races: row.races,
    wins: row.wins,
    podiums: row.podiums,
    winRate: round1((row.wins / Math.max(1, row.races)) * 100),
    averageWpm: row.average_wpm === null ? null : round1(row.average_wpm),
  }));
  return {
    entries,
    me,
    total: paged.total,
    page: query.page,
    pageSize: query.pageSize,
    from: from?.toISOString() ?? null,
    computedAt: computedAt.toISOString(),
  };
}

export async function ratingBoard(
  query: RatingBoardQuery,
  auth: AuthContext | undefined,
  now = new Date(),
): Promise<RatingBoard> {
  const season = await leaderboardRepository.findSeason(query.season, now);
  if (!season) throw HttpError.notFound("Season");
  const { rows, computedAt } = await snapshot<RatingRow>(`rating:${season.id}`, () =>
    leaderboardRepository.ratingRanking(season.id),
  );
  const paged = await paginate(rows, query, auth);
  const { entries, me } = await decorate(paged, (row) => ({
    rating: Math.round(row.rating),
    tier: ratingTier(row.rating),
    gamesPlayed: row.games_played,
  }));
  return {
    entries,
    me,
    total: paged.total,
    page: query.page,
    pageSize: query.pageSize,
    from: season.startsAt.toISOString(),
    computedAt: computedAt.toISOString(),
    season: { number: season.number, name: season.name, endsAt: season.endsAt.toISOString() },
  };
}

/** The viewer's standing on the main boards, from the same snapshots as the boards. */
export async function personalRankings(
  auth: AuthContext,
  now = new Date(),
): Promise<PersonalRanking[]> {
  const base = { page: 1, pageSize: 1, scope: "global" as const };
  const speed = async (label: string, period: LeaderboardPeriod, length: number) => {
    const board = await speedBoard(
      { ...base, period, mode: "time", length, language: "en" },
      auth,
      now,
    );
    return {
      board: `speed:${period}:time:${String(length)}`,
      label,
      rank: board.me?.rank ?? null,
      total: board.total,
      value: board.me?.wpm ?? null,
      unit: "wpm" as const,
    };
  };
  const results: PersonalRanking[] = await Promise.all([
    speed("15 s, all time", "all", 15),
    speed("30 s, all time", "all", 30),
    speed("60 s, all time", "all", 60),
    speed("60 s, this week", "week", 60),
  ]);
  const races = await raceBoard(
    { ...base, period: "month", type: "all", language: "en" },
    auth,
    now,
  );
  results.push({
    board: "races:month",
    label: "Race wins, this month",
    rank: races.me?.rank ?? null,
    total: races.total,
    value: races.me?.wins ?? null,
    unit: "wins",
  });
  const rating = await ratingBoard(base, auth, now).catch(() => null);
  if (rating) {
    results.push({
      board: "rating",
      label: `Rating, ${rating.season.name}`,
      rank: rating.me?.rank ?? null,
      total: rating.total,
      value: rating.me?.rating ?? null,
      unit: "rating",
    });
  }
  return results;
}

/** Tests only: forget cached rankings. */
export function clearLeaderboardCache(): void {
  rankings.invalidate();
}
