import { randomUUID } from "node:crypto";

import { apiErrorSchema, type ErrorCode } from "@typinglab/shared";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { createApp } from "../../app.js";
import { env } from "../../config/env.js";
import { prisma } from "../../services/database.js";
import { MemoryMailer, mailer } from "../../services/mailer.js";
import { TestClient } from "../../test/client.js";
import { startTestServer, type TestServer } from "../../test/http.js";
import { COOKIE_NAMES } from "./auth.cookies.js";

/**
 * End-to-end authentication flows against the development database. Every account is
 * created with a unique suffix and deleted (with all its data, via cascades) afterwards.
 */
let server: TestServer;
const run = randomUUID().slice(0, 8);
const createdEmails: string[] = [];
/** The in-memory transport tests read emails from (selected because NODE_ENV=test). */
function mailbox(): MemoryMailer {
  if (mailer instanceof MemoryMailer) return mailer;
  throw new Error("Tests require the in-memory mailer");
}

function newIdentity(label: string) {
  const username = `t_${run}_${label}`.slice(0, 24);
  const email = `${username}@example.test`;
  createdEmails.push(email);
  return { username, email, password: "correct horse battery" };
}

async function client(): Promise<TestClient> {
  return new TestClient(server.baseUrl).prime();
}

async function registered(label: string) {
  const identity = newIdentity(label);
  const browser = await client();
  const response = await browser.post("/auth/register", identity);
  expect(response.status).toBe(201);
  return { ...identity, browser };
}

async function code(response: Response): Promise<ErrorCode> {
  return apiErrorSchema.parse(await response.json()).error.code;
}

/** Pulls the token out of the latest email link sent to `to`. */
function tokenFromEmail(to: string): string {
  const match = /token=([A-Za-z0-9_-]{43})/.exec(mailbox().lastTo(to)?.text ?? "");
  if (!match?.[1]) throw new Error(`No token email for ${to}`);
  return match[1];
}

beforeAll(async () => {
  expect(env.NODE_ENV).toBe("test");
  expect(mailer).toBeInstanceOf(MemoryMailer);
  server = await startTestServer(createApp());
});

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { in: createdEmails } } });
  await server.close();
});

describe("registration", () => {
  it("creates the account, signs in with HTTP-only cookies and sends a verification email", async () => {
    const { email, browser } = await registered("reg");

    const access = browser.cookie(COOKIE_NAMES.access);
    const refresh = browser.cookie(COOKIE_NAMES.refresh);
    expect(access?.httpOnly).toBe(true);
    expect(refresh?.httpOnly).toBe(true);
    expect(refresh?.path).toBe("/api/v1/auth");
    expect(browser.cookie(COOKIE_NAMES.csrf)?.httpOnly).toBe(false);

    const session = await (await browser.get("/auth/session")).json();
    expect(session).toMatchObject({
      data: { authenticated: true, user: { emailVerified: false, role: "USER" } },
    });
    expect(mailbox().lastTo(email)?.subject).toMatch(/Confirm/);

    const stored = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(stored.passwordHash).toMatch(/^\$argon2id\$/);
    expect(stored.passwordHash).not.toContain("correct horse");
  });

  it("normalises email and username case", async () => {
    const identity = newIdentity("case");
    const browser = await client();
    const response = await browser.post("/auth/register", {
      ...identity,
      email: identity.email.toUpperCase(),
      username: identity.username.toUpperCase(),
    });
    expect(response.status).toBe(201);
    expect((await prisma.user.findUnique({ where: { email: identity.email } }))?.username).toBe(
      identity.username,
    );
  });

  it("rejects duplicates with 409 naming the field", async () => {
    const { email, username } = await registered("dup");
    const browser = await client();
    const byEmail = await browser.post("/auth/register", {
      email,
      username: `x${username}`.slice(0, 24),
      password: "another long password",
    });
    expect(byEmail.status).toBe(409);
    expect(apiErrorSchema.parse(await byEmail.json()).error.details).toEqual([
      { path: "body.email", message: "Already registered" },
    ]);
  });

  it("validates input with the shared rules", async () => {
    const browser = await client();
    const response = await browser.post("/auth/register", {
      email: "not-an-email",
      username: "admin",
      password: "short",
      extra: true,
    });
    expect(response.status).toBe(422);
    const paths = (apiErrorSchema.parse(await response.json()).error.details as { path: string }[])
      .map((issue) => issue.path)
      .sort();
    expect(paths).toEqual(["body", "body.email", "body.password", "body.username"]);
  });

  it("reports username availability", async () => {
    const { username } = await registered("avail");
    const check = async (name: string) =>
      (await (
        await fetch(`${server.baseUrl}/api/v1/auth/username-availability?username=${name}`)
      ).json()) as {
        data: { available: boolean; reason: string | null };
      };
    expect((await check(username)).data).toMatchObject({ available: false, reason: "taken" });
    expect((await check("admin")).data).toMatchObject({ available: false, reason: "invalid" });
    expect((await check(`free_${run}`)).data).toMatchObject({ available: true, reason: null });
  });
});

describe("CSRF protection", () => {
  it("rejects cookie-authenticated writes without the CSRF header", async () => {
    const { browser } = await registered("csrf");
    const response = await browser.post("/auth/logout", {}, { omitCsrf: true });
    expect(response.status).toBe(403);
    expect(await code(response)).toBe("CSRF_INVALID");
  });

  it("rejects writes from origins that are not allowed, even without cookies", async () => {
    const response = await fetch(`${server.baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: "https://evil.example" },
      body: JSON.stringify({ identifier: "x", password: "y" }),
    });
    expect(response.status).toBe(403);
    expect(await code(response)).toBe("CSRF_INVALID");
  });
});

describe("login and logout", () => {
  it("signs in with email or username and rejects bad credentials uniformly", async () => {
    const { email, username, password } = await registered("login");
    const browser = await client();

    for (const identifier of [email, username.toUpperCase()]) {
      expect((await browser.post("/auth/login", { identifier, password })).status).toBe(200);
    }
    const wrong = await browser.post("/auth/login", {
      identifier: email,
      password: "nope nope nope",
    });
    const unknown = await browser.post("/auth/login", {
      identifier: `nobody_${run}@example.test`,
      password,
    });
    for (const response of [wrong, unknown]) {
      expect(response.status).toBe(401);
      expect(apiErrorSchema.parse(await response.json()).error).toMatchObject({
        code: "INVALID_CREDENTIALS",
        message: "Incorrect email, username or password",
      });
    }
  });

  it("hints the client to refresh when only the refresh cookie remains", async () => {
    const { browser } = await registered("hint");
    browser.jar.delete(COOKIE_NAMES.access); // as if the 15-minute access cookie expired
    const before = (await (await browser.get("/auth/session")).json()) as {
      data: { authenticated: boolean; canRefresh: boolean };
    };
    expect(before.data).toEqual(
      expect.objectContaining({ authenticated: false, canRefresh: true }),
    );
    expect((await browser.post("/auth/refresh")).status).toBe(200);
    const after = (await (await browser.get("/auth/session")).json()) as {
      data: { authenticated: boolean };
    };
    expect(after.data.authenticated).toBe(true);
  });

  it("logs out: clears cookies and the refresh token stops working", async () => {
    const { browser } = await registered("logout");
    const refreshToken = browser.cookie(COOKIE_NAMES.refresh)?.value;
    expect((await browser.post("/auth/logout")).status).toBe(204);
    expect(browser.cookie(COOKIE_NAMES.access)).toBeUndefined();
    expect(browser.cookie(COOKIE_NAMES.refresh)).toBeUndefined();

    browser.jar.set(COOKIE_NAMES.refresh, {
      value: refreshToken ?? "",
      path: "/api/v1/auth",
      httpOnly: true,
    });
    expect((await browser.post("/auth/refresh")).status).toBe(401);
  });

  it("refuses suspended accounts after verifying the password", async () => {
    const { email, password, browser } = await registered("suspended");
    await prisma.user.update({ where: { email }, data: { status: "SUSPENDED" } });
    const login = await browser.post("/auth/login", { identifier: email, password });
    expect(login.status).toBe(403);
    expect((await browser.post("/auth/refresh")).status).toBe(401);
  });

  it("rate-limits repeated failures against one account", async () => {
    const { email } = await registered("ratelimit");
    const browser = await client();
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 11; attempt++) {
      statuses.push(
        (await browser.post("/auth/login", { identifier: email, password: "wrong password!" }))
          .status,
      );
    }
    expect(statuses.slice(0, 10).every((status) => status === 401)).toBe(true);
    expect(statuses[10]).toBe(429);
  });
});

describe("refresh-token rotation", () => {
  it("rotates the refresh token and issues a new access token", async () => {
    const { browser } = await registered("rotate");
    const before = browser.cookie(COOKIE_NAMES.refresh)?.value;
    const response = await browser.post("/auth/refresh");
    expect(response.status).toBe(200);
    expect(browser.cookie(COOKIE_NAMES.refresh)?.value).not.toBe(before);
    expect((await browser.get("/users/me")).status).toBe(200);
  });

  it("detects reuse of a rotated token and revokes the whole family", async () => {
    const { browser } = await registered("reuse");
    const stolen = browser.cookie(COOKIE_NAMES.refresh)?.value ?? "";
    await browser.post("/auth/refresh"); // legitimate rotation

    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now() + 11_000); // past the concurrent-refresh grace window
    try {
      const attacker = await client();
      attacker.jar.set(COOKIE_NAMES.refresh, {
        value: stolen,
        path: "/api/v1/auth",
        httpOnly: true,
      });
      expect((await attacker.post("/auth/refresh")).status).toBe(401);
      // The legitimate device's current token is now revoked too.
      expect((await browser.post("/auth/refresh")).status).toBe(401);
    } finally {
      vi.useRealTimers();
    }
  });

  it("tolerates two tabs refreshing at the same moment", async () => {
    const { browser } = await registered("race");
    const token = browser.cookie(COOKIE_NAMES.refresh)?.value ?? "";
    const tabB = await client();
    tabB.jar.set(COOKIE_NAMES.refresh, { value: token, path: "/api/v1/auth", httpOnly: true });
    expect((await browser.post("/auth/refresh")).status).toBe(200);
    expect((await tabB.post("/auth/refresh")).status).toBe(200);
    expect((await browser.post("/auth/refresh")).status).toBe(200);
  });
});

describe("email verification", () => {
  it("verifies once with the emailed token", async () => {
    const { email, browser } = await registered("verify");
    const token = tokenFromEmail(email);
    expect((await browser.post("/auth/email/verify", { token })).status).toBe(200);
    const session = (await (await browser.get("/auth/session")).json()) as {
      data: { user: { emailVerified: boolean } };
    };
    expect(session.data.user.emailVerified).toBe(true);
    expect((await browser.post("/auth/email/verify", { token })).status).toBe(400);
    expect((await browser.post("/auth/email/resend")).status).toBe(409);
  });

  it("resending supersedes the previous link", async () => {
    const { email, browser } = await registered("resend");
    const first = tokenFromEmail(email);
    expect((await browser.post("/auth/email/resend")).status).toBe(202);
    const second = tokenFromEmail(email);
    expect(second).not.toBe(first);
    expect((await browser.post("/auth/email/verify", { token: first })).status).toBe(400);
    expect((await browser.post("/auth/email/verify", { token: second })).status).toBe(200);
  });
});

describe("password reset", () => {
  it("does not reveal whether an email is registered", async () => {
    const browser = await client();
    const outboxSize = mailbox().outbox.length;
    const response = await browser.post("/auth/password/forgot", {
      email: `ghost_${run}@example.test`,
    });
    expect(response.status).toBe(202);
    expect(await response.json()).toEqual({ data: { accepted: true } });
    expect(mailbox().outbox.length).toBe(outboxSize);
  });

  it("resets the password once, signs out every device and verifies the email", async () => {
    const { email, password, browser } = await registered("reset");
    const otherDevice = await client();
    await otherDevice.post("/auth/login", { identifier: email, password });

    expect((await browser.post("/auth/password/forgot", { email })).status).toBe(202);
    const token = tokenFromEmail(email);

    const weak = await browser.post("/auth/password/reset", { token, password: "short" });
    expect(weak.status).toBe(422);

    const newPassword = "a brand new passphrase";
    expect(
      (await browser.post("/auth/password/reset", { token, password: newPassword })).status,
    ).toBe(200);
    expect(
      (await browser.post("/auth/password/reset", { token, password: newPassword })).status,
    ).toBe(400);

    expect((await otherDevice.post("/auth/refresh")).status).toBe(401);
    expect((await browser.post("/auth/login", { identifier: email, password })).status).toBe(401);
    expect(
      (await browser.post("/auth/login", { identifier: email, password: newPassword })).status,
    ).toBe(200);
    expect(
      (await prisma.user.findUniqueOrThrow({ where: { email } })).emailVerifiedAt,
    ).not.toBeNull();
    expect(mailbox().lastTo(email)?.subject).toMatch(/was changed/);
  });

  it("rejects expired reset links", async () => {
    const { email, browser } = await registered("expired");
    await browser.post("/auth/password/forgot", { email });
    const token = tokenFromEmail(email);
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now() + 31 * 60_000);
    try {
      const response = await browser.post("/auth/password/reset", {
        token,
        password: "another fine passphrase",
      });
      expect(response.status).toBe(400);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("password change", () => {
  it("requires the current password and signs out other devices only", async () => {
    const { email, password, browser } = await registered("change");
    const otherDevice = await client();
    await otherDevice.post("/auth/login", { identifier: email, password });
    await browser.post("/auth/refresh"); // the current device has rotated at least once

    const wrong = await browser.post("/auth/password/change", {
      currentPassword: "not my password",
      newPassword: "the next passphrase",
    });
    expect(wrong.status).toBe(422);
    expect(apiErrorSchema.parse(await wrong.json()).error.details).toEqual([
      { path: "body.currentPassword", message: "Current password is incorrect" },
    ]);

    const ok = await browser.post("/auth/password/change", {
      currentPassword: password,
      newPassword: "the next passphrase",
    });
    expect(ok.status).toBe(200);
    expect((await otherDevice.post("/auth/refresh")).status).toBe(401);
    expect((await browser.post("/auth/refresh")).status).toBe(200);
  });

  it("signs out everywhere on request", async () => {
    const { browser } = await registered("everywhere");
    expect((await browser.post("/auth/logout-all")).status).toBe(204);
    expect((await browser.post("/auth/refresh")).status).toBe(401);
  });
});
