import { existsSync } from "node:fs";

import { defineConfig } from "prisma/config";

if (existsSync(".env")) process.loadEnvFile(".env");

export default defineConfig({
  schema: "prisma/schema",
  migrations: { path: "prisma/migrations", seed: "node --import tsx prisma/seed.ts" },
  datasource: {
    // `prisma generate` does not need a live database, so allow it to run without one.
    url: process.env.DATABASE_URL ?? "postgresql://localhost:5432/typinglab",
  },
});
