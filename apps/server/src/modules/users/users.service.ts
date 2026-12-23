import {
  typingDisplaySchema,
  type CurrentUser,
  type PublicProfile,
  type UpdateProfileRequest,
  type UpdateUserPreferencesRequest,
  type UpdateUserSettingsRequest,
  type UserPreferences,
  type UserSettings,
} from "@typinglab/shared";

import type { AuthContext } from "../../types/auth.js";
import { HttpError } from "../../utils/http-error.js";
import { definedOnly } from "../../utils/http/filters.js";
import { deleteAvatarFile, storeAvatar } from "./users.avatar.js";
import { usersRepository, type PreferencesRow, type SettingsRow } from "./users.repository.js";

async function requireActiveUser(userId: string) {
  const user = await usersRepository.findWithProfile(userId);
  if (user?.status !== "ACTIVE" || !user.profile) throw HttpError.notFound("User");
  return { ...user, profile: user.profile };
}

/** Private view: only ever returned to the owner (it contains the email address). */
export async function getCurrentUser(auth: AuthContext): Promise<CurrentUser> {
  const user = await requireActiveUser(auth.userId);
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    role: user.role,
    emailVerified: user.emailVerifiedAt !== null,
    hasPassword: user.passwordHash !== null,
    createdAt: user.createdAt.toISOString(),
    profile: {
      displayName: user.profile.displayName,
      bio: user.profile.bio,
      avatarUrl: user.profile.avatarUrl,
      countryCode: user.profile.countryCode,
      location: user.profile.location,
      visibility: user.profile.visibility,
      xp: user.profile.xp,
    },
  };
}

/** Users can only edit their own profile: the id comes from the verified token, never the request. */
export async function updateProfile(
  auth: AuthContext,
  input: UpdateProfileRequest,
): Promise<CurrentUser> {
  await requireActiveUser(auth.userId);
  await usersRepository.updateProfile(auth.userId, definedOnly(input));
  return getCurrentUser(auth);
}

export async function setAvatar(
  auth: AuthContext,
  contentType: string | undefined,
  body: unknown,
): Promise<CurrentUser> {
  await requireActiveUser(auth.userId);
  const url = await storeAvatar(auth.userId, contentType, body);
  const previous = await usersRepository.replaceAvatar(auth.userId, url);
  await deleteAvatarFile(previous);
  return getCurrentUser(auth);
}

export async function removeAvatar(auth: AuthContext): Promise<CurrentUser> {
  await requireActiveUser(auth.userId);
  const previous = await usersRepository.replaceAvatar(auth.userId, null);
  await deleteAvatarFile(previous);
  return getCurrentUser(auth);
}

/** The display document is JSON: parsed (and repaired) on every read, never cast. */
const toSettings = ({ display, ...row }: SettingsRow): UserSettings => ({
  ...(row as Omit<UserSettings, "display">),
  display: typingDisplaySchema.parse(display),
});
const toPreferences = (row: PreferencesRow): UserPreferences => row as UserPreferences;

export async function getSettings(auth: AuthContext): Promise<UserSettings> {
  return toSettings(await usersRepository.getSettings(auth.userId));
}

export async function updateSettings(
  auth: AuthContext,
  input: UpdateUserSettingsRequest,
): Promise<UserSettings> {
  const { display, ...fields } = input;
  return toSettings(
    await usersRepository.updateSettings(auth.userId, definedOnly(fields), display ?? null),
  );
}

export async function getPreferences(auth: AuthContext): Promise<UserPreferences> {
  return toPreferences(await usersRepository.getPreferences(auth.userId));
}

export async function updatePreferences(
  auth: AuthContext,
  input: UpdateUserPreferencesRequest,
): Promise<UserPreferences> {
  return toPreferences(await usersRepository.updatePreferences(auth.userId, definedOnly(input)));
}

/**
 * Public profile, honouring the owner's visibility setting. Hidden profiles return 404
 * rather than 403 so their existence is not disclosed. Never includes the email address.
 */
/**
 * A user whose profile the viewer may see: active, and visible to them (public, friends-only
 * and they are friends, or their own). Hidden profiles and users who blocked the viewer, or
 * whom the viewer blocked, are reported as not found, so nothing reveals that they exist.
 */
export async function findVisibleUser(
  username: string,
  viewer: Pick<AuthContext, "userId"> | undefined,
) {
  const user = await usersRepository.findByUsernameWithProfile(username);
  if (user?.status !== "ACTIVE" || !user.profile) throw HttpError.notFound("User");
  const profile = user.profile;
  if (viewer?.userId === user.id) return { ...user, profile };
  const pair = viewer ? await usersRepository.pairStatus(viewer.userId, user.id) : null;
  if (pair === "BLOCKED") throw HttpError.notFound("User");
  const visible =
    profile.visibility === "PUBLIC" || (profile.visibility === "FRIENDS" && pair === "ACCEPTED");
  if (!visible) throw HttpError.notFound("User");
  return { ...user, profile };
}

export async function getPublicProfile(
  username: string,
  viewer: AuthContext | undefined,
): Promise<PublicProfile> {
  const user = await findVisibleUser(username, viewer);

  return {
    username: user.username,
    displayName: user.profile.displayName,
    bio: user.profile.bio,
    avatarUrl: user.profile.avatarUrl,
    countryCode: user.profile.countryCode,
    location: user.profile.location,
    xp: user.profile.xp,
    joinedAt: user.createdAt.toISOString(),
  };
}
