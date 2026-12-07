import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { prisma } from "../../services/database.js";
import { awardForTest, syncAchievementCatalogue } from "../achievements/achievements.engine.js";
import {
  clearLeaderboardCache,
  periodStart,
  raceBoard,
  ratingBoard,
} from "../leaderboard/leaderboard.service.js";
import { findActiveSeason, rateCompetition } from "./rating.service.js";

/**
 * Rating, achievements and leaderboards against the development database. Every row is
 * created for this run and removed afterwards.
 */
const run = randomUUID().slice(0, 8);
const userIds: string[] = [];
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
    expect(first.map((a) => a.code).sort()).toEqual(
      expect.arrayContaining(["ACCURACY_95", "FIRST_TEST", "PERSONAL_BEST", "WPM_50"]),
    );
    expect(first.map((a) => a.code)).not.toContain("WPM_75");
    const xp = (await prisma.userProfile.findUniqueOrThrow({ where: { userId: id } })).xp;
    expect(xp).toBeGreaterThan(0);

    const again = await awardForTest(id, facts);
    expect(again).toEqual([]);
    expect((await prisma.userProfile.findUniqueOrThrow({ where: { userId: id } })).xp).toBe(xp);
  });
});
