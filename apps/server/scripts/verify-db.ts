/**
 * Runs prisma/checks/constraints.sql with psql against DATABASE_URL.
 * Every statement runs in a rolled-back transaction; exits non-zero on the first FAIL.
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

if (existsSync(".env")) process.loadEnvFile(".env");

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  process.stderr.write("DATABASE_URL is not set\n");
  process.exit(1);
}

// psql does not understand Prisma's ?schema= parameter.
const url = new URL(databaseUrl);
url.searchParams.delete("schema");

const script = fileURLToPath(new URL("../prisma/checks/constraints.sql", import.meta.url));
const result = spawnSync("psql", [url.toString(), "-q", "-t", "-A", "-f", script], {
  stdio: "inherit",
});
process.exit(result.status ?? 1);
