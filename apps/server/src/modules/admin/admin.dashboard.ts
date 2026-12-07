import type { ActivityPoint, AdminDashboard } from "@typinglab/shared";

import { prisma } from "../../services/database.js";
import { TtlCache } from "../../utils/cache.js";
import { getRaceService } from "../race/race.instance.js";

/**
 * The admin dashboard (docs/ADMIN.md §3): counts and time series only, never a user.
 * Each figure is one aggregate query; the whole overview is cached for a minute, so
 * opening the dashboard repeatedly costs nothing. Live room counts are always current.
 *
 * Definitions:
 * - registered users: accounts not deleted;
 * - active users: users with a completed test or race (any typing attempt) in the period;
 * - tests completed: completed attempts in the test context (not drills, lessons or races);
 * - competitions: completed multiplayer races.
 */
const cache = new TtlCache(60_000);

interface Totals {
  registered: number;
  suspended: number;
  active30: number;
  active1: number;
  tests: number;
  competitions: number;
  open_reports: number;
}

interface SeriesRow {
  period: string;
  active_users: number;
  tests: number;
  races: number;
  signups: number;
}

interface ModeRow {
  mode: string;
  duration_seconds: number | null;
  word_count: number | null;
  language_code: string;
  tests: number;
}

const DAY_MS = 86_400_000;

function totals(now: Date) {
  const since30 = new Date(now.getTime() - 30 * DAY_MS);
  const since1 = new Date(now.getTime() - DAY_MS);
  return prisma.$queryRaw<Totals[]>`
    SELECT
      (SELECT COUNT(*)::int FROM users WHERE status <> 'DELETED') AS registered,
      (SELECT COUNT(*)::int FROM users WHERE status = 'SUSPENDED') AS suspended,
      (SELECT COUNT(DISTINCT user_id)::int FROM typing_attempts
        WHERE status = 'COMPLETED' AND completed_at >= ${since30}) AS active30,
      (SELECT COUNT(DISTINCT user_id)::int FROM typing_attempts
        WHERE status = 'COMPLETED' AND completed_at >= ${since1}) AS active1,
      (SELECT COUNT(*)::int FROM typing_attempts
        WHERE status = 'COMPLETED' AND context = 'TEST') AS tests,
      (SELECT COUNT(*)::int FROM competitions WHERE status = 'COMPLETED') AS competitions,
      (SELECT COUNT(*)::int FROM reported_content
        WHERE status IN ('OPEN', 'REVIEWING')) AS open_reports`;
}

/** Activity per UTC day (last `days`) or month (last `months`), including empty periods. */
function series(unit: "day" | "month", count: number, now: Date) {
  const format = unit === "day" ? "YYYY-MM-DD" : "YYYY-MM";
  const step = unit === "day" ? "1 day" : "1 month";
  return prisma.$queryRaw<SeriesRow[]>`
    WITH periods AS (
      SELECT generate_series(
        date_trunc(${unit}, ${now}::timestamptz AT TIME ZONE 'UTC') - (${count - 1} * ${step}::interval),
        date_trunc(${unit}, ${now}::timestamptz AT TIME ZONE 'UTC'),
        ${step}::interval
      ) AS start
    ),
    bounds AS (SELECT MIN(start) AS first FROM periods),
    attempts AS (
      SELECT date_trunc(${unit}, completed_at AT TIME ZONE 'UTC') AS start, user_id, context
      FROM typing_attempts, bounds
      WHERE status = 'COMPLETED' AND completed_at AT TIME ZONE 'UTC' >= bounds.first
    ),
    races AS (
      SELECT date_trunc(${unit}, ended_at AT TIME ZONE 'UTC') AS start
      FROM competitions, bounds
      WHERE status = 'COMPLETED' AND ended_at AT TIME ZONE 'UTC' >= bounds.first
    ),
    signups AS (
      SELECT date_trunc(${unit}, created_at AT TIME ZONE 'UTC') AS start
      FROM users, bounds
      WHERE created_at AT TIME ZONE 'UTC' >= bounds.first
    )
    SELECT to_char(p.start, ${format}) AS period,
      (SELECT COUNT(DISTINCT user_id)::int FROM attempts a WHERE a.start = p.start) AS active_users,
      (SELECT COUNT(*)::int FROM attempts a WHERE a.start = p.start AND a.context = 'TEST') AS tests,
      (SELECT COUNT(*)::int FROM races r WHERE r.start = p.start) AS races,
      (SELECT COUNT(*)::int FROM signups s WHERE s.start = p.start) AS signups
    FROM periods p
    ORDER BY p.start`;
}

function popularModes(now: Date) {
  const since = new Date(now.getTime() - 30 * DAY_MS);
  return prisma.$queryRaw<ModeRow[]>`
    SELECT t.mode::text AS mode, t.duration_seconds, t.word_count, t.language_code,
           COUNT(*)::int AS tests
    FROM typing_attempts a
    JOIN typing_tests t ON t.id = a.test_id
    WHERE a.status = 'COMPLETED' AND a.context = 'TEST' AND a.completed_at >= ${since}
    GROUP BY 1, 2, 3, 4
    ORDER BY tests DESC, mode, duration_seconds, word_count
    LIMIT 8`;
}

const MODE_NAMES: Record<string, string> = {
  TIME: "Time",
  WORDS: "Words",
  QUOTE: "Quote",
  CODE: "Code",
  CUSTOM: "Custom text",
};

export function modeLabel(row: Omit<ModeRow, "tests">): string {
  const name = MODE_NAMES[row.mode] ?? row.mode;
  const length =
    row.duration_seconds !== null
      ? ` ${String(row.duration_seconds)} s`
      : row.word_count !== null
        ? ` ${String(row.word_count)}`
        : "";
  return `${name}${length} · ${row.language_code}`;
}

const toPoint = (row: SeriesRow): ActivityPoint => ({
  period: row.period,
  activeUsers: row.active_users,
  testsCompleted: row.tests,
  races: row.races,
  signups: row.signups,
});

export async function adminDashboard(now = new Date()): Promise<AdminDashboard> {
  const stored = await cache.get("dashboard", async () => {
    const [[sums], daily, monthly, modes] = await Promise.all([
      totals(now),
      series("day", 30, now),
      series("month", 12, now),
      popularModes(now),
    ]);
    return {
      sums,
      daily: daily.map(toPoint),
      monthly: monthly.map(toPoint),
      popularModes: modes.map((row) => ({ label: modeLabel(row), tests: row.tests })),
      computedAt: now.toISOString(),
    };
  });
  const rooms = getRaceService()?.monitorRooms(Date.now()) ?? [];
  const sums = stored.sums;
  return {
    totals: {
      registeredUsers: sums?.registered ?? 0,
      activeUsers30d: sums?.active30 ?? 0,
      activeUsersToday: sums?.active1 ?? 0,
      suspendedUsers: sums?.suspended ?? 0,
      testsCompleted: sums?.tests ?? 0,
      competitionsCompleted: sums?.competitions ?? 0,
      activeRooms: rooms.length,
      playersInRooms: rooms.reduce((sum, room) => sum + room.players.length, 0),
      openReports: sums?.open_reports ?? 0,
    },
    daily: stored.daily,
    monthly: stored.monthly,
    popularModes: stored.popularModes,
    computedAt: stored.computedAt,
  };
}

/** Tests only. */
export function clearDashboardCache(): void {
  cache.invalidate();
}
