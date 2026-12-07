import { resolve } from "node:path";

import pg from "pg";

import { E2E_EMAIL_DOMAIN, E2E_PREFIX } from "./tests/support";

/**
 * Removes everything the run created: its races (hosted or joined by a test account, so
 * no empty rooms are left behind) and then the accounts, whose own data cascades.
 */
export default async function teardown(): Promise<void> {
  process.loadEnvFile(resolve(import.meta.dirname, "../apps/server/.env"));
  const client = new pg.Client({
    connectionString: process.env.DATABASE_URL,
    options: "-c TimeZone=UTC",
  });
  await client.connect();
  try {
    const pattern = `${E2E_PREFIX}%@${E2E_EMAIL_DOMAIN}`;
    await client.query(
      `DELETE FROM competitions c
        WHERE c.host_id IN (SELECT id FROM users WHERE email LIKE $1)
           OR EXISTS (SELECT 1 FROM competition_participants p
                        JOIN users u ON u.id = p.user_id
                       WHERE p.competition_id = c.id AND u.email LIKE $1)`,
      [pattern],
    );
    const { rowCount } = await client.query("DELETE FROM users WHERE email LIKE $1", [pattern]);
    process.stdout.write(`e2e teardown: removed ${String(rowCount ?? 0)} test accounts\n`);
  } finally {
    await client.end();
  }
}
