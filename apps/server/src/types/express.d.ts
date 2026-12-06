import type { AuthContext, AuthFailure } from "./auth.js";

declare global {
  namespace Express {
    interface Request {
      /** Correlation id (incoming X-Request-Id or generated). */
      id: string;
      /** Present when a valid access token was supplied. */
      auth?: AuthContext;
      /** Why a supplied token was rejected; surfaced only by routes that require auth. */
      authFailure?: AuthFailure;
    }
  }
}

export {};
