import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { ApiError, apiRequest, onSessionExpired } from "./api-client";

describe("ApiError.fieldErrors", () => {
  it("maps server issue paths to form field names, first message wins", () => {
    const error = new ApiError(422, "VALIDATION_FAILED", "Request validation failed", [
      { path: "body.email", message: "Enter a valid email address" },
      { path: "body.email", message: "second" },
      { path: "body.password", message: "Use at least 10 characters" },
      { path: "body", message: "Unrecognized key" },
    ]);
    expect(error.fieldErrors()).toEqual({
      email: "Enter a valid email address",
      password: "Use at least 10 characters",
    });
  });

  it("returns an empty map without details", () => {
    expect(new ApiError(401, "UNAUTHORIZED", "x").fieldErrors()).toEqual({});
  });
});

describe("apiRequest session refresh", () => {
  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  const unauthorized = (code: string) => json(401, { error: { code, message: code } });

  beforeEach(() => {
    vi.stubGlobal("document", { cookie: "tl_csrf=token123" });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each(["UNAUTHORIZED", "TOKEN_EXPIRED"])(
    "refreshes once on %s and retries the request",
    async (code) => {
      const fetchMock = vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(unauthorized(code))
        .mockResolvedValueOnce(json(200, { data: {} })) // POST /auth/refresh
        .mockResolvedValueOnce(json(200, { data: { saved: true } }));
      vi.stubGlobal("fetch", fetchMock);

      const result = await apiRequest("/users/me/settings", z.object({ saved: z.boolean() }), {
        method: "PATCH",
        body: { stopOnError: true },
      });

      expect(result).toEqual({ saved: true });
      expect(
        fetchMock.mock.calls.map(([input]) =>
          input instanceof Request ? input.url : input.toString(),
        ),
      ).toEqual(["/api/v1/users/me/settings", "/api/v1/auth/refresh", "/api/v1/users/me/settings"]);
      const refreshInit = fetchMock.mock.calls[1]?.[1];
      expect(refreshInit?.headers).toMatchObject({ "X-CSRF-Token": "token123" });
    },
  );

  it("signals session expiry when the refresh fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(unauthorized("UNAUTHORIZED"))
        .mockResolvedValueOnce(unauthorized("UNAUTHORIZED")),
    );
    const expired = vi.fn();
    const unsubscribe = onSessionExpired(expired);
    await expect(apiRequest("/users/me", z.object({}))).rejects.toMatchObject({ status: 401 });
    expect(expired).toHaveBeenCalledOnce();
    unsubscribe();
  });

  it("does not try to refresh for auth endpoints or wrong passwords", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(unauthorized("INVALID_CREDENTIALS"));
    vi.stubGlobal("fetch", fetchMock);
    await expect(
      apiRequest("/auth/login", z.object({}), { method: "POST", body: {} }),
    ).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});
