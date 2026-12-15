import { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../services/database.js";

/**
 * Leaderboard queries. Each returns the complete ranking for one board (every eligible
 * user, best first), computed in a single SQL statement; the service caches it briefly and
 * pages it in memory, so every page and every "your rank" come from the same snapshot.
 *
 * Eligible users: active accounts that haven't opted out (`show_on_leaderboards`).
 * Tiebreakers are explicit, so the order is total and stable.
 */

export interface SpeedRow {
  user_id: string;
  wpm: number;
  accuracy: number;
  achieved_at: Date;
}

export interface RaceRow {
  user_id: string;
  races: number;
  wins: number;
  podiums: number;
  average_wpm: number | null;
}

export interface RatingRow {
  user_id: string;
  rating: number;
  games_played: number;
}

const eligible = Prisma.sql`
  JOIN users u ON u.id = x.user_id AND u.status = 'ACTIVE' AND NOT u.is_guest
  LEFT JOIN user_preferences p ON p.user_id = x.user_id
  WHERE COALESCE(p.show_on_leaderboards, true)`;

/** A standard speed test: mode, length and language. */
export interface SpeedConfig {
  mode: "TIME" | "WORDS";
  length: number;
  language: string;
}

const speedLength = (input: SpeedConfig) =>
  input.mode === "TIME"
    ? Prisma.sql`t.duration_seconds = ${input.length}`
    : Prisma.sql`t.word_count = ${input.length}`;

export const leaderboardRepository = {
  /**
   * Best verified net wpm per user on a standard test (no punctuation, numbers or
   * variants), ordered by speed, then whoever reached it first. Served by the
   * (context, integrity_status, status, completed_at) index on typing_attempts.
   */
  speedRanking(
    input: SpeedConfig & { from: Date | null; until?: Date | null },
  ): Promise<SpeedRow[]> {
    const lengthFilter = speedLength(input);
    const since = input.from ? Prisma.sql`AND a.completed_at >= ${input.from}` : Prisma.empty;
    const until = input.until ? Prisma.sql`AND a.completed_at < ${input.until}` : Prisma.empty;
    return prisma.$queryRaw<SpeedRow[]>`
      WITH best AS (
        SELECT DISTINCT ON (a.user_id)
          a.user_id, r.wpm, r.accuracy, a.completed_at AS achieved_at
        FROM typing_attempts a
        JOIN typing_tests t ON t.id = a.test_id
        JOIN typing_results r ON r.attempt_id = a.id
        WHERE a.context = 'TEST' AND a.integrity_status = 'VERIFIED' AND a.status = 'COMPLETED'
          ${since} ${until}
          AND t.mode::text = ${input.mode} AND t.language_code = ${input.language}
          AND ${lengthFilter}
          AND t.variant = 'STANDARD' AND NOT t.punctuation AND NOT t.numbers
        ORDER BY a.user_id, r.wpm DESC, a.completed_at ASC
      )
      SELECT x.user_id, x.wpm, x.accuracy, x.achieved_at
      FROM best x
      ${eligible}
      ORDER BY x.wpm DESC, x.achieved_at ASC, x.user_id ASC`;
  },

  /**
   * Completed races per user in the period: wins (first place with at least two placed
   * players), podiums (top three with three or more players) and average verified wpm.
   * Ordered by wins, then win rate, then races, then speed.
   */
  raceRanking(input: {
    from: Date | null;
    type: string | null;
    language: string;
  }): Promise<RaceRow[]> {
    const since = input.from ? Prisma.sql`AND c.ended_at >= ${input.from}` : Prisma.empty;
    const type = input.type ? Prisma.sql`AND c.type::text = ${input.type}` : Prisma.empty;
    return prisma.$queryRaw<RaceRow[]>`
      WITH raced AS (
        SELECT cp.user_id, cp.final_place, counts.placed, counts.total,
               CASE WHEN a.integrity_status = 'VERIFIED' THEN r.wpm END AS wpm
        FROM competitions c
        JOIN competition_participants cp ON cp.competition_id = c.id
        CROSS JOIN LATERAL (
          SELECT COUNT(*) FILTER (WHERE o.final_place IS NOT NULL) AS placed, COUNT(*) AS total
          FROM competition_participants o WHERE o.competition_id = c.id
        ) counts
        LEFT JOIN competition_results cr ON cr.participant_id = cp.id AND cr.round = 1
        LEFT JOIN typing_attempts a ON a.id = cr.attempt_id
        LEFT JOIN typing_results r ON r.attempt_id = a.id
        WHERE c.status = 'COMPLETED' AND c.language_code = ${input.language} ${since} ${type}
      ),
      totals AS (
        SELECT user_id,
          COUNT(*)::int AS races,
          COUNT(*) FILTER (WHERE final_place = 1 AND placed >= 2)::int AS wins,
          COUNT(*) FILTER (WHERE final_place <= 3 AND total >= 3)::int AS podiums,
          AVG(wpm) AS average_wpm
        FROM raced GROUP BY user_id
      )
      SELECT x.user_id, x.races, x.wins, x.podiums, x.average_wpm
      FROM totals x
      ${eligible}
      ORDER BY x.wins DESC, x.wins::float / x.races DESC, x.races DESC,
               x.average_wpm DESC NULLS LAST, x.user_id ASC`;
  },

  /** Season ratings of players with at least one rated race. */
  ratingRanking(seasonId: string): Promise<RatingRow[]> {
    return prisma.$queryRaw<RatingRow[]>`
      SELECT x.user_id, x.rating, x.games_played
      FROM competition_ratings x
      ${eligible}
        AND x.season_id = ${seasonId}::uuid AND x.games_played > 0
      ORDER BY x.rating DESC, x.games_played DESC, x.user_id ASC`;
  },

  findSeason(number: number | undefined, now: Date) {
    return number === undefined
      ? prisma.season.findFirst({
          where: { startsAt: { lte: now }, endsAt: { gt: now } },
          orderBy: { startsAt: "desc" },
        })
      : prisma.season.findUnique({ where: { number } });
  },

  players(userIds: string[]) {
    return prisma.user.findMany({
      where: { id: { in: userIds } },
      select: {
        id: true,
        username: true,
        profile: { select: { displayName: true, avatarUrl: true, countryCode: true, xp: true } },
      },
    });
  },

  /** The latest verified net wpm of each user on one speed test, at most `limit` each. */
  recentSpeeds(
    userIds: string[],
    input: SpeedConfig,
    limit = 8,
  ): Promise<{ user_id: string; wpm: number[] }[]> {
    if (userIds.length === 0) return Promise.resolve([]);
    return prisma.$queryRaw<{ user_id: string; wpm: number[] }[]>`
      SELECT user_id, array_agg(wpm ORDER BY completed_at) AS wpm
      FROM (
        SELECT a.user_id, r.wpm, a.completed_at,
               row_number() OVER (PARTITION BY a.user_id ORDER BY a.completed_at DESC) AS n
        FROM typing_attempts a
        JOIN typing_tests t ON t.id = a.test_id
        JOIN typing_results r ON r.attempt_id = a.id
        WHERE a.user_id = ANY(${userIds}::uuid[])
          AND a.context = 'TEST' AND a.integrity_status = 'VERIFIED' AND a.status = 'COMPLETED'
          AND t.mode::text = ${input.mode} AND t.language_code = ${input.language}
          AND ${speedLength(input)}
          AND t.variant = 'STANDARD' AND NOT t.punctuation AND NOT t.numbers
      ) recent
      WHERE n <= ${limit}
      GROUP BY user_id`;
  },

  /** The latest completed tournaments with their bracket state. */
  completedTournaments(limit: number) {
    return prisma.tournament.findMany({
      where: { status: "COMPLETED" },
      orderBy: [{ startsAt: "desc" }, { createdAt: "desc" }],
      take: limit,
      select: { name: true, settings: true, startsAt: true, endsAt: true, createdAt: true },
    });
  },
};
