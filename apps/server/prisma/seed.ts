/**
 * Idempotent seed of reference data every environment needs: languages, the default
 * word set, a current ranked season, the achievement catalogue and the academy content
 * (courses, lessons, passages and exam templates). Safe to run repeatedly.
 * Usage: npm run db:seed (also run automatically by `prisma migrate reset`).
 */
import { existsSync } from "node:fs";

import { PrismaPg } from "@prisma/adapter-pg";
import { catalogueRecords, LANGUAGES, WORD_LISTS } from "@typinglab/shared";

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
  // Every typing language, and its common-words set (English and Urdu keep their old slugs).
  for (const language of Object.values(LANGUAGES)) {
    const row = {
      name: language.name,
      nativeName: language.nativeName,
      direction: language.direction === "rtl" ? ("RTL" as const) : ("LTR" as const),
    };
    await prisma.language.upsert({
      where: { code: language.code },
      create: { code: language.code, ...row },
      update: { ...row, isActive: true },
    });
    const words = [...WORD_LISTS[language.code]];
    const slug =
      language.code === "en"
        ? "english-200"
        : language.code === "ur"
          ? "urdu-common"
          : `${language.name.toLowerCase().replaceAll(" ", "-")}-common`;
    await prisma.wordSet.upsert({
      where: { slug },
      create: {
        slug,
        name: language.code === "en" ? "English 200" : `${language.name} common`,
        languageCode: language.code,
        difficulty: "BEGINNER",
        words,
      },
      update: { words },
    });
  }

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
