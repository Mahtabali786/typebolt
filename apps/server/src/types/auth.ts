import type { UserRole } from "@typinglab/shared";

/** Identity attached to a request by the `authenticate` middleware. */
export interface AuthContext {
  userId: string;
  role: UserRole;
  /** Refresh-token session that issued the access token, when known. */
  sessionId?: string;
}

export type AuthFailure = "UNAUTHORIZED" | "TOKEN_EXPIRED";
