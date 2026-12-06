import type { CurrentUser, PublicProfile } from "@typinglab/shared";

import type { AuthContext } from "../../types/auth.js";
import { HttpError } from "../../utils/http-error.js";
import { usersRepository } from "./users.repository.js";

export async function getCurrentUser(auth: AuthContext): Promise<CurrentUser> {
  const user = await usersRepository.findWithProfile(auth.userId);
  if (user?.status !== "ACTIVE") throw HttpError.notFound("User");
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    role: user.role,
    emailVerified: user.emailVerifiedAt !== null,
    createdAt: user.createdAt.toISOString(),
    profile: user.profile && {
      displayName: user.profile.displayName,
      avatarUrl: user.profile.avatarUrl,
      countryCode: user.profile.countryCode,
      visibility: user.profile.visibility,
      xp: user.profile.xp,
    },
  };
}

/**
 * Public profile, honouring the owner's visibility setting. Hidden profiles return 404
 * rather than 403 so their existence is not disclosed.
 */
export async function getPublicProfile(
  username: string,
  viewer: AuthContext | undefined,
): Promise<PublicProfile> {
  const user = await usersRepository.findByUsernameWithProfile(username);
  if (user?.status !== "ACTIVE" || !user.profile) throw HttpError.notFound("User");

  const isSelf = viewer?.userId === user.id;
  const visible =
    isSelf ||
    user.profile.visibility === "PUBLIC" ||
    (user.profile.visibility === "FRIENDS" &&
      viewer !== undefined &&
      (await usersRepository.areFriends(viewer.userId, user.id)));
  if (!visible) throw HttpError.notFound("User");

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
