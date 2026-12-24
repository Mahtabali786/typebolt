import type { RacesPlayed } from "@typinglab/shared";

import { prisma } from "../../services/database.js";
import { TtlCache } from "../../utils/cache.js";

/**
 * Finished races per language for the lobby's "Races played" table: today (so far),
 * yesterday, the last 7 and the last 30 days, in UTC days. Cancelled races don't count.
 * The lobby polls it, so the answer is cached briefly.
 */

const DAY_MS = 86_400_000;

const cache = new TtlCache(60_000, 10 * 60_000);

interface Row {
  language: string;
  today: bigint;
  yesterday: bigint;
  last7: bigint;
  last30: bigint;
}

export function racesPlayed(now = new Date()): Promise<RacesPlayed> {
  // Keyed by day, so yesterday's count is never shown as today's.
  const day = now.toISOString().slice(0, 10);
  return cache.get(day, () => countRaces(now), now.getTime());
}

async function countRaces(now: Date): Promise<RacesPlayed> {
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const yesterday = new Date(today.getTime() - DAY_MS);
  // "Last 7 days" and "last 30 days" include today.
  const week = new Date(today.getTime() - 6 * DAY_MS);
  const month = new Date(today.getTime() - 29 * DAY_MS);

  const rows = await prisma.$queryRaw<Row[]>`
    SELECT language_code AS language,
           count(*) FILTER (WHERE ended_at >= ${today}) AS today,
           count(*) FILTER (WHERE ended_at >= ${yesterday} AND ended_at < ${today}) AS yesterday,
           count(*) FILTER (WHERE ended_at >= ${week}) AS last7,
           count(*) AS last30
    FROM competitions
    WHERE status = 'COMPLETED' AND ended_at >= ${month}
    GROUP BY language_code
    ORDER BY last30 DESC, language_code`;

  const languages = rows.map((row) => ({
    language: row.language,
    today: Number(row.today),
    yesterday: Number(row.yesterday),
    last7Days: Number(row.last7),
    last30Days: Number(row.last30),
  }));
  const sum = (key: "today" | "yesterday" | "last7Days" | "last30Days") =>
    languages.reduce((total, row) => total + row[key], 0);
  return {
    total: {
      today: sum("today"),
      yesterday: sum("yesterday"),
      last7Days: sum("last7Days"),
      last30Days: sum("last30Days"),
    },
    languages,
  };
}
