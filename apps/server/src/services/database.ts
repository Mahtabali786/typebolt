import { PrismaPg } from "@prisma/adapter-pg";

import { env } from "../config/env.js";
import { PrismaClient } from "../generated/prisma/client.js";

/**
 * Every session runs in UTC. The driver sends JavaScript Dates as UTC wall-clock text
 * without an offset (in typed queries and raw SQL alike); in any other session time zone
 * Postgres reads that text as local time and every stored or compared timestamp shifts by
 * the zone's offset. `database.test.ts` guards this.
 */
export const DATABASE_SESSION_OPTIONS = "-c TimeZone=UTC";

/**
 * How long an unused connection stays open. The driver's default is 10 seconds, so on a quiet
 * site nearly every visitor paid for a new connection (TCP, TLS and sign-in: half a second
 * with a database in another region). Kept under the five minutes after which hosted
 * databases commonly suspend and drop connections themselves.
 */
const CONNECTION_IDLE_MS = 4 * 60_000;

export const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: env.DATABASE_URL,
    options: DATABASE_SESSION_OPTIONS,
    idleTimeoutMillis: CONNECTION_IDLE_MS,
    keepAlive: true,
  }),
});

/** Resolves `true` when the database answers within `timeoutMs`. Never throws. */
export async function isDatabaseReachable(timeoutMs = 2000): Promise<boolean> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<false>((resolve) => {
    timer = setTimeout(() => {
      resolve(false);
    }, timeoutMs);
  });
  try {
    const ping = prisma.$queryRaw`SELECT 1`.then(() => true).catch(() => false);
    return await Promise.race([ping, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
