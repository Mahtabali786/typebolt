import {
  CHAMPION_PERIODS,
  levelInfo,
  ratingTier,
  SPEED_BOARD_DURATIONS,
  SPEED_BOARD_WORD_COUNTS,
  type Champion,
  type ChampionPeriod,
  type Champions,
  type LeaderboardPeriod,
  type PersonalRanking,
  type RaceBoard,
  type RaceBoardQuery,
  type RatingBoard,
  type RatingBoardQuery,
  type SpeedBoard,
  type SpeedBoardQuery,
  type SpeedEntry,
} from "@typinglab/shared";

import type { AuthContext } from "../../types/auth.js";
import { TtlCache } from "../../utils/cache.js";
import { HttpError } from "../../utils/http-error.js";
import { friendIds } from "../social/social.repository.js";
import {
  leaderboardRepository,
  type RaceRow,
  type RatingRow,
  type SpeedConfig,
  type SpeedRow,
} from "./leaderboard.repository.js";

/**
 * Leaderboards. A board's full ranking is computed by one query and cached for a minute
 * (`rankings`), then paged in memory. Every page of a board, the viewer's own rank and the
 * friends view (the global ranking filtered to friends, ranks recounted) come from the same
 * snapshot, so they never contradict each other. A board in use is at most a minute stale;
 * the first visitor after a quiet spell sees the last one (up to five minutes old) at once
 * while it is computed again.
 */
const rankings = new TtlCache(60_000, 4 * 60_000);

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
  /** The users ranked on this view (friends only on the friends view); null = everyone. */
  circle: Set<string> | null;
}

async function paginate<R extends { user_id: string }>(
  rows: R[],
  query: { page: number; pageSize: number; scope: "global" | "friends" },
  auth: AuthContext | undefined,
): Promise<Paged<R>> {
  let ranked = rows;
  let circle: Set<string> | null = null;
  if (query.scope === "friends") {
    if (!auth) throw new HttpError("UNAUTHORIZED", "Sign in to see your friends' rankings");
    const friends = new Set([...(await friendIds(auth.userId)), auth.userId]);
    circle = friends;
    ranked = rows.filter((row) => friends.has(row.user_id));
  }
  const start = (query.page - 1) * query.pageSize;
  const page = ranked
    .slice(start, start + query.pageSize)
    .map((row, index) => ({ row, rank: start + index + 1 }));
  const mine = auth ? ranked.findIndex((row) => row.user_id === auth.userId) : -1;
  const own = mine >= 0 ? ranked[mine] : undefined;
  const me = own ? { row: own, rank: mine + 1 } : null;
  return { page, me, total: ranked.length, circle };
}

type Players = Map<string, Awaited<ReturnType<typeof leaderboardRepository.players>>[number]>;

async function loadPlayers(userIds: string[]): Promise<Players> {
  const ids = [...new Set(userIds)];
  if (ids.length === 0) return new Map();
  return new Map((await leaderboardRepository.players(ids)).map((user) => [user.id, user]));
}

/** Loads the display details for a page (and the viewer), then builds its entries. */
async function decorate<R extends { user_id: string }, E>(
  paged: Pick<Paged<R>, "page" | "me">,
  build: (row: R) => E,
) {
  const ids = paged.page.map((entry) => entry.row.user_id);
  if (paged.me) ids.push(paged.me.row.user_id);
  return dress(paged, await loadPlayers(ids), build);
}

/** The entries of a page (and the viewer's own) with their display details. */
function dress<R extends { user_id: string }, E>(
  paged: Pick<Paged<R>, "page" | "me">,
  players: Players,
  build: (row: R) => E,
) {
  const entry = ({ row, rank }: { row: R; rank: number }) => {
    const user = players.get(row.user_id);
    return {
      rank,
      username: user?.username ?? "",
      displayName: user?.profile?.displayName ?? user?.username ?? "",
      avatarUrl: user?.profile?.avatarUrl ?? null,
      countryCode: user?.profile?.countryCode ?? null,
      level: levelInfo(user?.profile?.xp ?? 0).level,
      ...build(row),
    };
  };
  return {
    entries: paged.page.map(entry),
    me: paged.me ? entry(paged.me) : null,
  };
}

const round1 = (value: number) => Math.round(value * 10) / 10;

/** How far back a board's rank change looks: a day, or three hours on today's board. */
export function changeSince(period: LeaderboardPeriod, now: Date): Date {
  return new Date(now.getTime() - (period === "day" ? 3 : 24) * 3_600_000);
}

const speedConfig = (
  query: Pick<SpeedBoardQuery, "mode" | "length" | "language">,
): SpeedConfig => ({
  mode: query.mode === "time" ? "TIME" : "WORDS",
  length: query.length,
  language: query.language,
});

/** One speed ranking, cached under a key that names everything it depends on. */
function speedSnapshot(config: SpeedConfig, from: Date | null, until: Date | null = null) {
  const key = `speed:${from?.toISOString() ?? ""}:${until?.toISOString() ?? ""}:${config.mode}:${String(config.length)}:${config.language}`;
  return snapshot<SpeedRow>(key, () =>
    leaderboardRepository.speedRanking({ ...config, from, until }),
  );
}

/** Rank (1-based) of every user in rows, counting only the circle when there is one. */
function ranksOf(rows: readonly SpeedRow[], circle: Set<string> | null): Map<string, number> {
  const ranks = new Map<string, number>();
  for (const row of rows) {
    if (circle && !circle.has(row.user_id)) continue;
    ranks.set(row.user_id, ranks.size + 1);
  }
  return ranks;
}

export async function speedBoard(
  query: SpeedBoardQuery,
  auth: AuthContext | undefined,
  now = new Date(),
): Promise<SpeedBoard> {
  const from = periodStart(query.period, now);
  const config = speedConfig(query);
  // The change is measured against a snapshot taken on the hour, so it stays cached.
  const since = changeSince(query.period, now);
  since.setUTCMinutes(0, 0, 0);
  const [{ rows, computedAt }, before] = await Promise.all([
    speedSnapshot(config, from),
    speedSnapshot(config, from, since),
  ]);
  const paged = await paginate(rows, query, auth);
  const previous = ranksOf(before.rows, paged.circle);
  const ranked = paged.circle ? rows.filter((row) => paged.circle?.has(row.user_id)) : rows;
  const change = (row: SpeedRow, rank: number) => {
    const old = previous.get(row.user_id);
    return old === undefined ? null : old - rank;
  };

  // Biggest climbers among those who were already on the board.
  const risers = ranked
    .map((row, index) => ({ row, rank: index + 1 }))
    .filter(({ row, rank }) => (change(row, rank) ?? 0) > 0)
    .sort((a, b) => (change(b.row, b.rank) ?? 0) - (change(a.row, a.rank) ?? 0) || a.rank - b.rank)
    .slice(0, 3);

  const shown = [...paged.page, ...risers, ...(paged.me ? [paged.me] : [])];
  const shownIds = [...new Set(shown.map(({ row }) => row.user_id))];
  const [speeds, players] = await Promise.all([
    leaderboardRepository.recentSpeeds(shownIds, config),
    loadPlayers(shownIds),
  ]);
  const recent = new Map(speeds.map((entry) => [entry.user_id, entry.wpm.map(round1)]));
  const build = (row: SpeedRow) => ({
    wpm: round1(row.wpm),
    accuracy: round1(row.accuracy),
    achievedAt: row.achieved_at.toISOString(),
    recent: recent.get(row.user_id) ?? [],
  });
  const withChange = (entry: Omit<SpeedEntry, "change">): SpeedEntry => {
    const row = shown.find((item) => item.rank === entry.rank)?.row;
    return { ...entry, change: row ? change(row, entry.rank) : null };
  };
  const { entries, me } = dress(paged, players, build);
  const climbers = dress({ page: risers, me: null }, players, build);
  return {
    entries: entries.map(withChange),
    me: me ? withChange(me) : null,
    risers: climbers.entries.map(withChange),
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

// --- Champions -----------------------------------------------------------------------------

/** The champions boards are all on the headline test: 60 seconds, English. */
const CHAMPION_CONFIG: SpeedConfig = { mode: "TIME", length: 60, language: "en" };

/** The start of the period before the one that began at `start`. */
export function previousStart(period: ChampionPeriod, start: Date): Date {
  const before = new Date(start);
  if (period === "day") before.setUTCDate(before.getUTCDate() - 1);
  if (period === "week") before.setUTCDate(before.getUTCDate() - 7);
  if (period === "month") before.setUTCMonth(before.getUTCMonth() - 1);
  return before;
}

async function championsOf(
  picks: { userId: string; wpm: number | null; accuracy: number | null; label: string; at: Date }[],
): Promise<Champion[]> {
  const players = await loadPlayers(picks.map((pick) => pick.userId));
  return picks.flatMap((pick) => {
    const user = players.get(pick.userId);
    if (!user) return [];
    return [
      {
        username: user.username,
        displayName: user.profile?.displayName ?? user.username,
        avatarUrl: user.profile?.avatarUrl ?? null,
        countryCode: user.profile?.countryCode ?? null,
        level: levelInfo(user.profile?.xp ?? 0).level,
        wpm: pick.wpm === null ? null : round1(pick.wpm),
        accuracy: pick.accuracy === null ? null : round1(pick.accuracy),
        label: pick.label,
        at: pick.at.toISOString(),
      },
    ];
  });
}

const speedPick = (row: SpeedRow, label: string) => ({
  userId: row.user_id,
  wpm: row.wpm,
  accuracy: row.accuracy,
  label,
  at: row.achieved_at,
});

/**
 * Daily, weekly and monthly champions (the leaders so far and the last winners), the latest
 * tournament winners and the all-time record holder of every speed board.
 */
export function champions(now = new Date()): Promise<Champions> {
  // Keyed by day: at midnight UTC the periods start over.
  return rankings.get(`champions:${now.toISOString().slice(0, 10)}`, () => loadChampions(now));
}

async function loadChampions(now: Date): Promise<Champions> {
  const periods = await Promise.all(
    CHAMPION_PERIODS.map(async (period) => {
      const from = periodStart(period, now);
      if (!from) throw new Error("Champion periods always have a start");
      const [current, last] = await Promise.all([
        speedSnapshot(CHAMPION_CONFIG, from),
        speedSnapshot(CHAMPION_CONFIG, previousStart(period, from), from),
      ]);
      const label = period === "day" ? "Today" : period === "week" ? "This week" : "This month";
      const winner = last.rows[0];
      const [leaders, previous] = await Promise.all([
        championsOf(current.rows.slice(0, 3).map((row) => speedPick(row, label))),
        winner
          ? championsOf([
              speedPick(
                winner,
                period === "day" ? "Yesterday" : period === "week" ? "Last week" : "Last month",
              ),
            ])
          : Promise.resolve([]),
      ]);
      return { period, from: from.toISOString(), leaders, previous: previous[0] ?? null };
    }),
  );

  const boards = [
    ...SPEED_BOARD_DURATIONS.map((length) => ({
      config: { mode: "TIME" as const, length, language: "en" },
      label: `${String(length)} s`,
    })),
    ...SPEED_BOARD_WORD_COUNTS.map((length) => ({
      config: { mode: "WORDS" as const, length, language: "en" },
      label: `${String(length)} words`,
    })),
  ];
  const records = await Promise.all(
    boards.map(async ({ config, label }) => {
      const top = (await speedSnapshot(config, null)).rows[0];
      return top ? speedPick(top, label) : null;
    }),
  );

  return {
    periods,
    // The weekly cup was retired: no tournament winners to list.
    tournaments: [],
    hallOfFame: await championsOf(records.filter((record) => record !== null)),
    computedAt: now.toISOString(),
  };
}

/** Tests only: forget cached rankings. */
export function clearLeaderboardCache(): void {
  rankings.invalidate();
}
