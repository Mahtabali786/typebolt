import type { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../services/database.js";
import { NOT_IMPORTED } from "../tests/tests.repository.js";

const settingsSelect = {
  defaultMode: true,
  defaultDurationSeconds: true,
  defaultLanguageCode: true,
  quickRestart: true,
  stopOnError: true,
  hideUiWhileTyping: true,
  caretStyle: true,
  smoothCaret: true,
  keyboardLayout: true,
  boardMode: true,
  soundOnKeypress: true,
  display: true,
} satisfies Prisma.UserSettingsSelect;

const preferencesSelect = {
  theme: true,
  locale: true,
  timeZone: true,
  emailProductUpdates: true,
  emailWeeklySummary: true,
  notifyFriendRequests: true,
  notifyRaceInvites: true,
  showOnLeaderboards: true,
  allowFriendRequests: true,
} satisfies Prisma.UserPreferencesSelect;

export type SettingsRow = Prisma.UserSettingsGetPayload<{ select: typeof settingsSelect }>;
export type PreferencesRow = Prisma.UserPreferencesGetPayload<{ select: typeof preferencesSelect }>;

export const usersRepository = {
  findIdentity(id: string) {
    return prisma.user.findUnique({
      where: { id },
      select: { id: true, role: true, status: true },
    });
  },

  findWithProfile(id: string) {
    return prisma.user.findUnique({ where: { id }, include: { profile: true } });
  },

  findByUsernameWithProfile(username: string) {
    return prisma.user.findUnique({ where: { username }, include: { profile: true } });
  },

  /** Verified, completed tests: count, best and averages (profile stats). */
  testStats(userId: string) {
    return prisma.$queryRaw<
      {
        tests: number;
        best: number | null;
        average_wpm: number | null;
        average_accuracy: number | null;
      }[]
    >`
      SELECT COUNT(*)::int AS tests, MAX(r.wpm) AS best,
             AVG(r.wpm) AS average_wpm, AVG(r.accuracy) AS average_accuracy
      FROM typing_attempts a
      JOIN typing_results r ON r.attempt_id = a.id
      WHERE a.user_id = ${userId}::uuid AND a.context = 'TEST'
        AND a.status = 'COMPLETED' AND a.integrity_status = 'VERIFIED' AND ${NOT_IMPORTED}`;
  },

  /** WPM of the latest verified, completed tests, newest first. */
  async recentWpm(userId: string, take: number): Promise<number[]> {
    const rows = await prisma.$queryRaw<{ wpm: number }[]>`
      SELECT r.wpm
      FROM typing_attempts a
      JOIN typing_results r ON r.attempt_id = a.id
      WHERE a.user_id = ${userId}::uuid AND a.context = 'TEST'
        AND a.status = 'COMPLETED' AND a.integrity_status = 'VERIFIED' AND ${NOT_IMPORTED}
      ORDER BY a.completed_at DESC
      LIMIT ${take}`;
    return rows.map((row) => row.wpm);
  },

  /** Completed races and wins, counted as on the race leaderboard. */
  raceStats(userId: string) {
    return prisma.$queryRaw<{ races: number; wins: number }[]>`
      SELECT COUNT(*)::int AS races,
             COUNT(*) FILTER (WHERE cp.final_place = 1 AND (
               SELECT COUNT(*) FROM competition_participants o
               WHERE o.competition_id = c.id AND o.final_place IS NOT NULL) >= 2)::int AS wins
      FROM competition_participants cp
      JOIN competitions c ON c.id = cp.competition_id
      WHERE cp.user_id = ${userId}::uuid AND c.status = 'COMPLETED'`;
  },

  seasonRating(userId: string, seasonId: string) {
    return prisma.competitionRating.findUnique({
      where: { userId_seasonId: { userId, seasonId } },
      select: { rating: true, gamesPlayed: true },
    });
  },

  unlockedAchievements(userId: string) {
    return prisma.userAchievement.findMany({
      where: { userId, unlockedAt: { not: null } },
      orderBy: { unlockedAt: "desc" },
      select: {
        unlockedAt: true,
        achievement: { select: { code: true, name: true, description: true } },
      },
    });
  },

  /** Results the user published as cards, newest first. */
  sharedResults(userId: string, take: number) {
    return prisma.typingResult.findMany({
      where: { attempt: { userId }, sharedAt: { not: null } },
      orderBy: { sharedAt: "desc" },
      take,
      select: { attemptId: true, sharedAt: true, wpm: true, accuracy: true, speedSamples: true },
    });
  },

  /** The status of the pair's friendship row (one row per pair), or null if none. */
  async pairStatus(userA: string, userB: string) {
    const [low, high] = userA < userB ? [userA, userB] : [userB, userA];
    const friendship = await prisma.friendship.findUnique({
      where: { userLowId_userHighId: { userLowId: low, userHighId: high } },
      select: { status: true },
    });
    return friendship?.status ?? null;
  },

  updateProfile(userId: string, data: Prisma.UserProfileUpdateInput) {
    return prisma.userProfile.update({ where: { userId }, data });
  },

  /** Swaps the avatar and returns the previous URL so the old file can be deleted. */
  async replaceAvatar(userId: string, avatarUrl: string | null): Promise<string | null> {
    return prisma.$transaction(async (tx) => {
      const current = await tx.userProfile.findUnique({
        where: { userId },
        select: { avatarUrl: true },
      });
      await tx.userProfile.update({ where: { userId }, data: { avatarUrl } });
      return current?.avatarUrl ?? null;
    });
  },

  /** Settings rows are created at registration; upsert keeps older accounts working. */
  getSettings(userId: string) {
    return prisma.userSettings.upsert({
      where: { userId },
      create: { userId },
      update: {},
      select: settingsSelect,
    });
  },

  /**
   * Updates typing settings. A display change is merged into the stored document in SQL
   * (`display || patch`), so two tabs changing different display options never overwrite
   * each other's change.
   */
  updateSettings(
    userId: string,
    data: Partial<Omit<SettingsRow, "display">>,
    displayPatch: Record<string, unknown> | null,
  ) {
    return prisma.$transaction(async (tx) => {
      await tx.userSettings.upsert({ where: { userId }, create: { userId }, update: {} });
      if (displayPatch && Object.keys(displayPatch).length > 0) {
        await tx.$executeRaw`
          UPDATE user_settings
          SET display = display || ${JSON.stringify(displayPatch)}::jsonb, updated_at = now()
          WHERE user_id = ${userId}::uuid`;
      }
      return tx.userSettings.update({ where: { userId }, data, select: settingsSelect });
    });
  },

  getPreferences(userId: string) {
    return prisma.userPreferences.upsert({
      where: { userId },
      create: { userId },
      update: {},
      select: preferencesSelect,
    });
  },

  updatePreferences(userId: string, data: Partial<PreferencesRow>) {
    return prisma.userPreferences.upsert({
      where: { userId },
      create: { ...data, userId },
      update: data,
      select: preferencesSelect,
    });
  },
};
