import { USER_ROLES } from "@typinglab/shared";
import { errors, jwtVerify, SignJWT } from "jose";
import { z } from "zod";

import { env } from "../../config/env.js";
import type { AuthContext } from "../../types/auth.js";
import { HttpError } from "../../utils/http-error.js";

const ISSUER = "typinglab-api";
const AUDIENCE = "typinglab";
const ALGORITHM = "HS256";

const secret = new TextEncoder().encode(env.JWT_ACCESS_SECRET);

const claimsSchema = z.object({
  sub: z.uuid(),
  role: z.enum(USER_ROLES),
  sid: z.uuid().optional(),
});

/** Signs a short-lived access token. Refresh tokens are opaque and stored hashed (AuthSession). */
export async function signAccessToken(
  context: AuthContext,
  ttlSeconds: number = env.ACCESS_TOKEN_TTL_SECONDS,
): Promise<string> {
  return new SignJWT({ role: context.role, ...(context.sessionId && { sid: context.sessionId }) })
    .setProtectedHeader({ alg: ALGORITHM, typ: "JWT" })
    .setSubject(context.userId)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${ttlSeconds}s`)
    .sign(secret);
}

/** Verifies signature, issuer, audience, algorithm and expiry; throws HttpError on failure. */
export async function verifyAccessToken(token: string): Promise<AuthContext> {
  try {
    const { payload } = await jwtVerify(token, secret, {
      issuer: ISSUER,
      audience: AUDIENCE,
      algorithms: [ALGORITHM],
    });
    const claims = claimsSchema.parse(payload);
    return { userId: claims.sub, role: claims.role, ...(claims.sid && { sessionId: claims.sid }) };
  } catch (error) {
    if (error instanceof errors.JWTExpired) {
      throw new HttpError("TOKEN_EXPIRED", "Access token expired");
    }
    throw new HttpError("UNAUTHORIZED", "Invalid access token");
  }
}
