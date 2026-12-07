/**
 * Idempotent seed of reference data every environment needs: languages, the default
 * word set, a current ranked season, the achievement catalogue and the academy content
 * (courses, lessons, passages and exam templates). Safe to run repeatedly.
 * Usage: npm run db:seed (also run automatically by `prisma migrate reset`).
 */
import { existsSync } from "node:fs";

import { PrismaPg } from "@prisma/adapter-pg";
import { catalogueRecords, WORD_LISTS } from "@typinglab/shared";

import { PrismaClient } from "../src/generated/prisma/client.js";
import { seedContent } from "./content/seed-content.js";

if (existsSync(".env")) process.loadEnvFile(".env");
const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is not set");

const prisma = new PrismaClient({
  // UTC sessions, as in src/services/database.ts.
  adapter: new PrismaPg({ connectionString, options: "-c TimeZone=UTC" }),
});

/** The calendar quarter containing `now`, in UTC. */
function currentQuarter(now: Date): { startsAt: Date; endsAt: Date } {
  const startMonth = Math.floor(now.getUTCMonth() / 3) * 3;
  return {
    startsAt: new Date(Date.UTC(now.getUTCFullYear(), startMonth, 1)),
    endsAt: new Date(Date.UTC(now.getUTCFullYear(), startMonth + 3, 1)),
  };
}

async function main(): Promise<void> {
  await prisma.language.upsert({
    where: { code: "en" },
    create: { code: "en", name: "English", nativeName: "English", direction: "LTR" },
    update: {},
  });
  await prisma.language.upsert({
    where: { code: "ur" },
    create: { code: "ur", name: "Urdu", nativeName: "اردو", direction: "RTL" },
    update: { isActive: true },
  });

  await prisma.wordSet.upsert({
    where: { slug: "english-200" },
    create: {
      slug: "english-200",
      name: "English 200",
      languageCode: "en",
      difficulty: "BEGINNER",
      words: [...WORD_LISTS.en],
    },
    update: { words: [...WORD_LISTS.en] },
  });

  await prisma.wordSet.upsert({
    where: { slug: "urdu-common" },
    create: {
      slug: "urdu-common",
      name: "Urdu common",
      languageCode: "ur",
      difficulty: "BEGINNER",
      words: [...WORD_LISTS.ur],
    },
    update: { words: [...WORD_LISTS.ur] },
  });

  const now = new Date();
  const hasCurrentSeason = await prisma.season.findFirst({
    where: { startsAt: { lte: now }, endsAt: { gt: now } },
  });
  if (!hasCurrentSeason) {
    const latest = await prisma.season.findFirst({ orderBy: { number: "desc" } });
    const number = (latest?.number ?? 0) + 1;
    await prisma.season.create({
      data: { number, name: `Season ${number}`, ...currentQuarter(now) },
    });
  }

  // The catalogue lives in @typinglab/shared, where its rules are evaluated too.
  for (const { code, ...data } of catalogueRecords()) {
    // Existing achievements keep their staff-managed fields; only the rule follows code.
    await prisma.achievement.upsert({
      where: { code },
      create: { code, ...data },
      update: { category: data.category, criteria: data.criteria, target: data.target },
    });
  }

  await seedContent(prisma);
}

main()
  .then(() => {
    process.stdout.write("Seed complete\n");
  })
  .catch((error: unknown) => {
    process.stderr.write(`Seed failed: ${String(error)}\n`);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
