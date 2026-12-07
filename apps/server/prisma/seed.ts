/**
 * Idempotent seed of reference data every environment needs: languages, the default
 * word set, a current ranked season, the achievement catalogue and the academy content
 * (courses, lessons, passages and exam templates). Safe to run repeatedly.
 * Usage: npm run db:seed (also run automatically by `prisma migrate reset`).
 */
import { existsSync } from "node:fs";

import { PrismaPg } from "@prisma/adapter-pg";
import { WORD_LISTS } from "@typinglab/shared";

import { PrismaClient } from "../src/generated/prisma/client.js";
import { seedContent } from "./content/seed-content.js";

if (existsSync(".env")) process.loadEnvFile(".env");
const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is not set");

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

/** The calendar quarter containing `now`, in UTC. */
function currentQuarter(now: Date): { startsAt: Date; endsAt: Date } {
  const startMonth = Math.floor(now.getUTCMonth() / 3) * 3;
  return {
    startsAt: new Date(Date.UTC(now.getUTCFullYear(), startMonth, 1)),
    endsAt: new Date(Date.UTC(now.getUTCFullYear(), startMonth + 3, 1)),
  };
}

const ACHIEVEMENTS = [
  {
    code: "CENTURY",
    name: "Century",
    description: "Reach 100 wpm in any test.",
    category: "SPEED",
    criteria: { minWpm: 100 },
    xpReward: 200,
    sortOrder: 10,
  },
  {
    code: "CLUB_150",
    name: "150 club",
    description: "Reach 150 wpm in any test.",
    category: "SPEED",
    criteria: { minWpm: 150 },
    xpReward: 500,
    sortOrder: 20,
  },
  {
    code: "CLEAN_SHEET",
    name: "Clean sheet",
    description: "Finish a test with 100% accuracy.",
    category: "ACCURACY",
    criteria: { minAccuracy: 100 },
    xpReward: 150,
    sortOrder: 30,
  },
  {
    code: "THREE_WEEKS",
    name: "Three weeks",
    description: "Keep a 21-day practice streak.",
    category: "STREAK",
    criteria: { streakDays: 21 },
    xpReward: 300,
    sortOrder: 40,
  },
  {
    code: "FIRST_WIN",
    name: "First win",
    description: "Win a ranked race.",
    category: "COMPETITION",
    criteria: { rankedWins: 1 },
    xpReward: 100,
    sortOrder: 50,
  },
  {
    code: "PODIUM_5",
    name: "Podium ×5",
    description: "Finish in the top three of five races.",
    category: "COMPETITION",
    criteria: { podiums: 5 },
    target: 5,
    xpReward: 250,
    sortOrder: 60,
  },
] as const;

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

  for (const achievement of ACHIEVEMENTS) {
    const { code, ...data } = achievement;
    await prisma.achievement.upsert({
      where: { code },
      create: { code, ...data },
      update: data,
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
