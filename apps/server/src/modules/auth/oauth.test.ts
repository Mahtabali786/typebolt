import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import type { OAuthProviderConfig } from "./oauth.providers.js";
import {
  beginAuthorization,
  completeAuthorization,
  OAuthFailure,
  safeNext,
  type OAuthState,
} from "./oauth.service.js";

const provider: OAuthProviderConfig = {
  id: "google",
  dbProvider: "GOOGLE",
  clientId: "client-123",
  clientSecret: "secret",
  authorizeUrl: "https://accounts.example.com/authorize",
  tokenUrl: "https://accounts.example.com/token",
  scope: "openid email profile",
  authorizeParams: { prompt: "select_account" },
  fetchProfile: () => Promise.reject(new Error("not used")),
};
const redirect = "http://localhost:3000/api/v1/auth/oauth/google/callback";
const meta = { userAgent: null, ipAddress: null };

describe("OAuth: where to go after signing in", () => {
  it("keeps paths on this site", () => {
    expect(safeNext("/leaderboards?period=week")).toBe("/leaderboards?period=week");
    expect(safeNext("/")).toBe("/");
  });

  it("refuses anything that could leave the site", () => {
    for (const next of [
      "//evil.example",
      "https://evil.example",
      "/\\evil.example",
      "evil",
      "",
      42,
      null,
    ]) {
      expect(safeNext(next)).toBe("/");
    }
  });
});

describe("OAuth: the authorize request", () => {
  it("sends the client, redirect, state and a PKCE S256 challenge", () => {
    const { url, state } = beginAuthorization(provider, redirect, "/race");
    const params = new URL(url).searchParams;
    expect(url.startsWith(provider.authorizeUrl)).toBe(true);
    expect(params.get("client_id")).toBe("client-123");
    expect(params.get("redirect_uri")).toBe(redirect);
    expect(params.get("response_type")).toBe("code");
    expect(params.get("scope")).toBe("openid email profile");
    expect(params.get("prompt")).toBe("select_account");
    expect(params.get("state")).toBe(state.state);
    expect(params.get("code_challenge_method")).toBe("S256");
    expect(params.get("code_challenge")).toBe(
      createHash("sha256").update(state.verifier).digest("base64url"),
    );
    expect(state).toMatchObject({ provider: "google", next: "/race" });
  });

  it("draws a fresh state and verifier every time", () => {
    const first = beginAuthorization(provider, redirect, "/").state;
    const second = beginAuthorization(provider, redirect, "/").state;
    expect(first.state).not.toBe(second.state);
    expect(first.verifier).not.toBe(second.verifier);
    expect(first.state.length).toBeGreaterThanOrEqual(43);
  });
});

describe("OAuth: the callback refuses before touching the provider", () => {
  const saved: OAuthState = { provider: "google", state: "abc", verifier: "v", next: "/" };
  const reason = (promise: Promise<unknown>) =>
    promise.then(
      () => "signed in",
      (error: unknown) => (error instanceof OAuthFailure ? error.reason : "other"),
    );

  it("treats a denied consent screen as cancelled", async () => {
    await expect(
      reason(
        completeAuthorization(
          provider,
          { code: undefined, state: "abc", error: "access_denied" },
          saved,
          redirect,
          meta,
        ),
      ),
    ).resolves.toBe("cancelled");
  });

  it("refuses a state that doesn't match this browser's", async () => {
    for (const [state, stored] of [
      ["other", saved],
      [undefined, saved],
      ["abc", null],
      ["abc", { ...saved, provider: "github" }],
    ] as const) {
      await expect(
        reason(
          completeAuthorization(
            provider,
            { code: "code", state, error: undefined },
            stored,
            redirect,
            meta,
          ),
        ),
      ).resolves.toBe("failed");
    }
  });

  it("refuses a callback without a code", async () => {
    await expect(
      reason(
        completeAuthorization(
          provider,
          { code: undefined, state: "abc", error: undefined },
          saved,
          redirect,
          meta,
        ),
      ),
    ).resolves.toBe("failed");
  });
});
