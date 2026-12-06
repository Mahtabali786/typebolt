import type { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../services/database.js";

const settingsSelect = {
  defaultMode: true,
  defaultDurationSeconds: true,
  defaultLanguageCode: true,
  quickRestart: true,
  stopOnError: true,
  hideUiWhileTyping: true,
  caretStyle: true,
  smoothCaret: true,
  textSize: true,
  keyboardLayout: true,
  boardMode: true,
  soundOnKeypress: true,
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

  async areFriends(userA: string, userB: string): Promise<boolean> {
    const [low, high] = userA < userB ? [userA, userB] : [userB, userA];
    const friendship = await prisma.friendship.findUnique({
      where: { userLowId_userHighId: { userLowId: low, userHighId: high } },
      select: { status: true },
    });
    return friendship?.status === "ACCEPTED";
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

  updateSettings(userId: string, data: Partial<SettingsRow>) {
    return prisma.userSettings.upsert({
      where: { userId },
      create: { ...data, userId },
      update: data,
      select: settingsSelect,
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
