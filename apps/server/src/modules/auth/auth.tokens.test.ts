import { afterEach, describe, expect, it, vi } from "vitest";

import { HttpError } from "../../utils/http-error.js";
import { signAccessToken, verifyAccessToken } from "./auth.tokens.js";

const context = { userId: "0193a000-0000-7000-8000-000000000001", role: "USER" as const };

afterEach(() => {
  vi.useRealTimers();
});

describe("access tokens", () => {
  it("round-trips the auth context", async () => {
    const token = await signAccessToken({
      ...context,
      sessionId: "0193a000-0000-7000-8000-0000000000aa",
    });
    await expect(verifyAccessToken(token)).resolves.toEqual({
      ...context,
      sessionId: "0193a000-0000-7000-8000-0000000000aa",
    });
  });

  it("rejects expired tokens with TOKEN_EXPIRED", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    const token = await signAccessToken(context, 60);
    vi.setSystemTime(new Date("2026-01-01T00:02:00Z"));
    await expect(verifyAccessToken(token)).rejects.toMatchObject({ code: "TOKEN_EXPIRED" });
  });

  it("rejects tampered tokens with UNAUTHORIZED", async () => {
    const token = await signAccessToken(context);
    const [header, payload, signature] = token.split(".") as [string, string, string];
    const forged = Buffer.from(
      JSON.stringify({
        ...JSON.parse(Buffer.from(payload, "base64url").toString()),
        role: "ADMIN",
      }),
    ).toString("base64url");
    const error = await verifyAccessToken(`${header}.${forged}.${signature}`).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(HttpError);
    expect(error).toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("rejects garbage", async () => {
    await expect(verifyAccessToken("not-a-jwt")).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
});
