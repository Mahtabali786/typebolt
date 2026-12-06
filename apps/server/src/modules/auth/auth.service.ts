import type { AuthSession } from "@typinglab/shared";

import type { AuthContext } from "../../types/auth.js";
import { usersRepository } from "../users/users.repository.js";

/**
 * Describes the caller's session. A structurally valid token is not enough: the account
 * must still exist and be active, so suspended or deleted users read as signed out.
 */
export async function getSession(auth: AuthContext | undefined): Promise<AuthSession> {
  if (!auth) return { authenticated: false, user: null };
  const user = await usersRepository.findIdentity(auth.userId);
  if (user?.status !== "ACTIVE") return { authenticated: false, user: null };
  return { authenticated: true, user: { id: user.id, role: user.role } };
}
