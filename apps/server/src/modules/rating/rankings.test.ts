import { EMPTY_SHOWCASE, LEVEL_THRESHOLDS, levelInfo, testXp } from "@typinglab/shared";
import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { prisma } from "../../services/database.js";
import { awardForTest, syncAchievementCatalogue } from "../achievements/achievements.engine.js";
import { getProgression, saveShowcase } from "../achievements/achievements.service.js";
import {
  champions,
  clearLeaderboardCache,
  periodStart,
  previousStart,
  raceBoard,
  ratingBoard,
  speedBoard,
} from "../leaderboard/leaderboard.service.js";
import { findActiveSeason, rateCompetition } from "./rating.service.js";

/**
 * Rating, achievements and leaderboards against the development database. Every row is
 * created for this run and removed afterwards.
 */
const run = randomUUID().slice(0, 8);
const userIds: string[] = [];
const testIds: string[] = [];

/** A verified 60-second Icelandic test (a board no other data uses) finished at `at`. */
async function speedResult(userId: string, wpm: number, at: Date) {
  const test = await prisma.typingTest.create({
    data: {
      mode: "TIME",
      languageCode: "is",
      durationSeconds: 60,
      content: "test",
      configKey: `r_${run}`,
    },
  });
  testIds.push(test.id);
  const attempt = await prisma.typingAttempt.create({
    data: {
      userId,
      testId: test.id,
      context: "TEST",
      status: "COMPLETED",
      integrityStatus: "VERIFIED",
      startedAt: at,
      expiresAt: at,
      completedAt: at,
    },
  });
  await prisma.typingResult.create({
    data: {
      attemptId: attempt.id,
      wpm,
      rawWpm: wpm,
      accuracy: 97,
      consistency: 80,
      correctChars: wpm * 5,
      incorrectChars: 0,
      extraChars: 0,
      missedChars: 0,
      durationMs: 60_000,
      speedSamples: [],
      keyStats: {},
    },
  });
}
let seasonId: string;

async function user(label: string): Promise<string> {
  const username = `r_${run}_${label}`;
  const created = await prisma.user.create({
    data: {
      email: `${username}@example.test`,
      username,
      profile: { create: { displayName: username } },
    },
  });
  userIds.push(created.id);
  return created.id;
}

/** A finished ranked race with the given places (null = unplaced). */
async function rankedRace(places: [string, number | null][], endedAt = new Date()) {
  const competition = await prisma.competition.create({
    data: {
      type: "RANKED",
      status: "COMPLETED",
      languageCode: "en",
      settings: {},
      seasonId,
      startedAt: new Date(endedAt.getTime() - 60_000),
      endedAt,
      participants: {
        create: places.map(([userId, place]) => ({
          userId,
          status: place === null ? ("LEFT" as const) : ("FINISHED" as const),
          finalPlace: place,
        })),
      },
    },
  });
  return competition.id;
}

beforeAll(async () => {
  const season = await findActiveSeason();
  if (!season) throw new Error("Seed the database first (no active season)");
  seasonId = season.id;
  await syncAchievementCatalogue();
});

afterAll(async () => {
  await prisma.competition.deleteMany({
    where: { participants: { some: { userId: { in: userIds } } } },
  });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  await prisma.typingTest.deleteMany({ where: { id: { in: testIds } } });
});

describe("rateCompetition", () => {
  it("applies Elo once, even when called twice at the same time", async () => {
    const [winner, loser] = [await user("w"), await user("l")];
    const raceId = await rankedRace([
      [winner, 1],
      [loser, 2],
    ]);

    const [first, second] = await Promise.all([rateCompetition(raceId), rateCompetition(raceId)]);
    const applied = [first, second].filter((result) => result !== null);
    expect(applied).toHaveLength(1);
    expect(await rateCompetition(raceId)).toBeNull();

    const ratings = await prisma.competitionRating.findMany({
      where: { seasonId, userId: { in: [winner, loser] } },
    });
    const of = (id: string) => ratings.find((row) => row.userId === id);
    // Equal 1500 ratings, provisional K = 40: the winner gains 20, the loser drops 20.
    expect(of(winner)).toMatchObject({ rating: 1520, gamesPlayed: 1, peakRating: 1520 });
    expect(of(loser)).toMatchObject({ rating: 1480, gamesPlayed: 1, peakRating: 1500 });

    const participants = await prisma.competitionParticipant.findMany({
      where: { competitionId: raceId },
      orderBy: { finalPlace: "asc" },
    });
    expect(participants.map((p) => [p.ratingBefore, p.ratingAfter])).toEqual([
      [1500, 1520],
      [1500, 1480],
    ]);
  });

  it("treats a tie as a draw and someone who left as a loss", async () => {
    const [a, b, quitter] = [await user("a"), await user("b"), await user("q")];
    const raceId = await rankedRace([
      [a, 1],
      [b, 1],
      [quitter, null],
    ]);
    const changes = await rateCompetition(raceId);
    const delta = (key: string) => changes?.find((change) => change.key === key)?.delta;
    expect(delta(a)).toBe(delta(b));
    expect(delta(a)).toBeGreaterThan(0);
    expect(delta(quitter)).toBeLessThan(0);
  });

  it("never rates an unranked race", async () => {
    const [a, b] = [await user("u1"), await user("u2")];
    const raceId = await rankedRace([
      [a, 1],
      [b, 2],
    ]);
    await prisma.competition.update({
      where: { id: raceId },
      data: { type: "QUICK", seasonId: null },
    });
    expect(await rateCompetition(raceId)).toBeNull();
  });
});

describe("leaderboards", () => {
  it("ranks pages and the viewer's own row from the same snapshot", async () => {
    clearLeaderboardCache();
    const winner = userIds[0] ?? "";
    const board = await ratingBoard(
      { page: 1, pageSize: 100, scope: "global" },
      { userId: winner, role: "USER" },
    );
    const mine = board.entries.find((entry) => entry.username === `r_${run}_w`);
    expect(board.me).toEqual(mine);
    expect(board.me).toMatchObject({ rating: 1520, tier: "Gold", gamesPlayed: 1 });
    // Ranks are 1..n in order, rating never increases down the board.
    board.entries.forEach((entry, index) => {
      expect(entry.rank).toBe(index + 1);
      if (index > 0)
        expect(entry.rating).toBeLessThanOrEqual(board.entries[index - 1]?.rating ?? 0);
    });
  });

  it("counts ranked wins on the race board", async () => {
    clearLeaderboardCache();
    const board = await raceBoard(
      { page: 1, pageSize: 1, scope: "global", period: "all", type: "RANKED", language: "en" },
      { userId: userIds[0] ?? "", role: "USER" },
    );
    expect(board.me).toMatchObject({ races: 1, wins: 1, winRate: 100 });
  });

  it("shows each player's rank change since yesterday and the biggest climbers", async () => {
    clearLeaderboardCache();
    const [fast, slow, fresh] = [await user("sa"), await user("sb"), await user("sc")];
    const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000);
    await speedResult(fast, 300, daysAgo(3));
    await speedResult(slow, 290, daysAgo(2));
    await speedResult(slow, 310, new Date()); // overtakes fast today
    await speedResult(fresh, 305, new Date()); // new on the board today
    const board = await speedBoard(
      {
        page: 1,
        pageSize: 10,
        scope: "global",
        period: "all",
        mode: "time",
        length: 60,
        language: "is",
      },
      { userId: slow, role: "USER" },
    );
    const byName = new Map(board.entries.map((entry) => [entry.username, entry]));
    expect(byName.get(`r_${run}_sb`)).toMatchObject({ rank: 1, change: 1, recent: [290, 310] });
    expect(byName.get(`r_${run}_sc`)).toMatchObject({ rank: 2, change: null });
    expect(byName.get(`r_${run}_sa`)).toMatchObject({ rank: 3, change: -2 });
    expect(board.risers.map((entry) => entry.username)).toEqual([`r_${run}_sb`]);
    expect(board.me?.change).toBe(1);
  });

  it("lists the champions of each period", async () => {
    const result = await champions();
    expect(result.periods.map((period) => period.period)).toEqual(["day", "week", "month"]);
    const monday = new Date("2026-12-07T00:00:00Z");
    expect(previousStart("week", monday).toISOString()).toBe("2026-11-30T00:00:00.000Z");
    expect(previousStart("month", new Date("2026-12-01T00:00:00Z")).toISOString()).toBe(
      "2026-11-01T00:00:00.000Z",
    );
  });

  it("uses UTC calendar periods starting on Monday", () => {
    const thursday = new Date("2026-12-10T15:00:00Z");
    expect(periodStart("day", thursday)?.toISOString()).toBe("2026-12-10T00:00:00.000Z");
    expect(periodStart("week", thursday)?.toISOString()).toBe("2026-12-07T00:00:00.000Z");
    expect(periodStart("month", thursday)?.toISOString()).toBe("2026-12-01T00:00:00.000Z");
    expect(periodStart("all", thursday)).toBeNull();
    const sunday = new Date("2026-12-13T23:59:00Z");
    expect(periodStart("week", sunday)?.toISOString()).toBe("2026-12-07T00:00:00.000Z");
  });
});

describe("achievements", () => {
  it("unlocks once and awards XP once", async () => {
    const id = await user("ach");
    const facts = {
      wpm: 52,
      accuracy: 96,
      consistency: 70,
      durationMs: 30_000,
      correctChars: 120,
      isPersonalBest: true,
    };
    const first = await awardForTest(id, facts);
    expect(first.unlocked.map((a) => a.code).sort()).toEqual(
      expect.arrayContaining(["ACCURACY_95", "FIRST_TEST", "PERSONAL_BEST", "WPM_50", "WPM_30"]),
    );
    expect(first.unlocked.map((a) => a.code)).not.toContain("WPM_75");
    const xp = (await prisma.userProfile.findUniqueOrThrow({ where: { userId: id } })).xp;
    expect(xp).toBeGreaterThan(0);
    expect(first.xp?.total).toBe(xp);

    // The same run again: no achievement twice, only the run's own XP.
    const again = await awardForTest(id, facts);
    expect(again.unlocked).toEqual([]);
    const run = testXp({ durationMs: 30_000, accuracy: 96, isPersonalBest: true, streakDays: 1 });
    expect(again.xp).toEqual({ gained: run, total: xp + run });
  });

  it("unlocks ranks from XP and keeps the showcase to what's earned", async () => {
    const id = await user("rank");
    // Enough XP for level 6 (Intermediate): the next event unlocks the rank insignia.
    await prisma.userProfile.update({
      where: { userId: id },
      data: { xp: LEVEL_THRESHOLDS[5] ?? 0 },
    });
    const earned = await awardForTest(id, {
      wpm: 20,
      accuracy: 80,
      consistency: 40,
      durationMs: 15_000,
      correctChars: 30,
      isPersonalBest: false,
    });
    expect(earned.unlocked.map((a) => a.code)).toContain("RANK_INTERMEDIATE");

    const progression = await getProgression(id);
    expect(levelInfo(progression.xp).level).toBeGreaterThanOrEqual(6);
    await expect(saveShowcase(id, { ...EMPTY_SHOWCASE, title: "centurion" })).rejects.toThrow();
    const saved = await saveShowcase(id, {
      ...EMPTY_SHOWCASE,
      title: "apprentice",
      frame: "bronze",
      featured: ["RANK_INTERMEDIATE"],
    });
    expect(saved).toMatchObject({ title: "apprentice", frame: "bronze" });
    expect((await getProgression(id)).showcase.featured).toEqual(["RANK_INTERMEDIATE"]);
  });
});
