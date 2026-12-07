import { randomUUID } from "node:crypto";

import {
  adminChallengeSchema,
  adminDashboardSchema,
  adminReportSchema,
  adminUserDetailSchema,
  adminUserSchema,
  apiErrorSchema,
  dataEnvelope,
  pageEnvelope,
  platformSettingsSchema,
} from "@typinglab/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { createApp } from "../../app.js";
import { prisma } from "../../services/database.js";
import { TestClient } from "../../test/client.js";
import { startTestServer, type TestServer } from "../../test/http.js";
import { clearDashboardCache } from "./admin.dashboard.js";

/**
 * The admin area end to end, with real accounts: an admin, a moderator and two players.
 * Everything created here is removed afterwards. Settings changes are limited to the
 * announcement (and restored), so parallel test files are unaffected.
 */
let server: TestServer;
const run = randomUUID().slice(0, 8);
const password = "correct horse battery";
const emails: string[] = [];

interface Account {
  id: string;
  username: string;
  email: string;
  client: TestClient;
}

async function account(label: string, role: "USER" | "MODERATOR" | "ADMIN" = "USER") {
  const username = `ad_${run}_${label}`;
  const email = `${username}@example.test`;
  emails.push(email);
  const client = await new TestClient(server.baseUrl).prime();
  expect((await client.post("/auth/register", { email, username, password })).status).toBe(201);
  const user = await prisma.user.update({ where: { email }, data: { role } });
  return { id: user.id, username, email, client } satisfies Account;
}

async function data<T extends z.ZodType>(response: Response, schema: T): Promise<z.output<T>> {
  expect(response.status).toBeLessThan(300);
  return (dataEnvelope(schema).parse(await response.json()) as { data: z.output<T> }).data;
}

const code = async (response: Response) => apiErrorSchema.parse(await response.json()).error.code;

let admin: Account;
let moderator: Account;
let player: Account;
let other: Account;

beforeAll(async () => {
  server = await startTestServer(createApp());
  [admin, moderator, player, other] = await Promise.all([
    account("adm", "ADMIN"),
    account("mod", "MODERATOR"),
    account("ply"),
    account("oth"),
  ]);
});

afterAll(async () => {
  const ids = [admin, moderator, player, other].map((user) => user.id);
  await prisma.adminAuditLog.deleteMany({ where: { actorId: { in: ids } } });
  await prisma.dailyChallenge.deleteMany({ where: { title: { endsWith: run } } });
  await prisma.user.deleteMany({ where: { email: { in: emails } } });
  await server.close();
});

describe("authorization", () => {
  it("lets players in nowhere and moderators only into moderation", async () => {
    expect((await player.client.get("/admin/dashboard")).status).toBe(403);
    expect((await player.client.get("/admin/users")).status).toBe(403);

    expect((await moderator.client.get("/admin/dashboard")).status).toBe(200);
    expect((await moderator.client.get("/admin/reports")).status).toBe(200);
    for (const path of ["/admin/settings", "/admin/audit-logs", "/admin/content/passages"]) {
      expect((await moderator.client.get(path)).status).toBe(403);
    }
    expect(
      (
        await moderator.client.post(`/admin/users/${player.id}/role`, {
          role: "ADMIN",
          reason: "promote",
          confirmUsername: player.username,
        })
      ).status,
    ).toBe(403);
  });

  it("applies a demotion at once, without waiting for the token to expire", async () => {
    const temp = await account("tmp", "MODERATOR");
    expect((await temp.client.get("/admin/dashboard")).status).toBe(200);
    await prisma.user.update({ where: { id: temp.id }, data: { role: "USER" } });
    expect((await temp.client.get("/admin/dashboard")).status).toBe(403);
  });
});

describe("dashboard", () => {
  it("returns aggregates only", async () => {
    clearDashboardCache();
    const response = await admin.client.get("/admin/dashboard");
    const text = await response.clone().text();
    const dashboard = await data(response, adminDashboardSchema);
    expect(dashboard.totals.registeredUsers).toBeGreaterThanOrEqual(4);
    expect(dashboard.daily).toHaveLength(30);
    expect(dashboard.monthly).toHaveLength(12);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(text).not.toContain("@example.test");
  });
});

describe("user management", () => {
  it("finds users without exposing email addresses", async () => {
    const response = await moderator.client.get(`/admin/users?q=${run}&sort=username`);
    const text = await response.clone().text();
    const page = pageEnvelope(adminUserSchema).parse(await response.json());
    expect(page.data.map((user) => user.username)).toContain(player.username);
    expect(text).not.toContain("@example.test");
    expect(text).not.toContain("passwordHash");
  });

  it("suspends safely: confirmation, no self-action, staff protected, audited", async () => {
    const url = `/admin/users/${player.id}/suspend`;
    expect(
      await code(await moderator.client.post(url, { reason: "spam", confirmUsername: "nope" })),
    ).toBe("VALIDATION_FAILED");
    expect(
      (
        await moderator.client.post(`/admin/users/${moderator.id}/suspend`, {
          reason: "test",
          confirmUsername: moderator.username,
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await moderator.client.post(`/admin/users/${admin.id}/suspend`, {
          reason: "test",
          confirmUsername: admin.username,
        })
      ).status,
    ).toBe(403);

    await data(
      await moderator.client.post(url, {
        reason: "spam links",
        confirmUsername: player.username,
      }),
      adminUserSchema,
    );
    // Signed out everywhere, and can't sign in again.
    expect((await player.client.post("/auth/refresh")).status).toBe(401);
    expect(
      (await player.client.post("/auth/login", { identifier: player.email, password })).status,
    ).not.toBe(200);

    const detail = await data(
      await admin.client.get(`/admin/users/${player.id}`),
      adminUserDetailSchema,
    );
    expect(detail.status).toBe("SUSPENDED");
    expect(detail.history[0]).toMatchObject({
      action: "user.suspend",
      actor: { username: moderator.username },
      metadata: { reason: "spam links" },
    });

    await data(
      await moderator.client.post(`/admin/users/${player.id}/reactivate`, { reason: "appeal" }),
      adminUserSchema,
    );
    expect(
      (await player.client.post("/auth/login", { identifier: player.email, password })).status,
    ).toBe(200);
  });

  it("lets admins change roles, with confirmation", async () => {
    const url = `/admin/users/${other.id}/role`;
    const promoted = await data(
      await admin.client.post(url, {
        role: "MODERATOR",
        reason: "trusted",
        confirmUsername: other.username,
      }),
      adminUserSchema,
    );
    expect(promoted.role).toBe("MODERATOR");
    await admin.client.post(url, { role: "USER", reason: "undo", confirmUsername: other.username });
  });
});

describe("reports", () => {
  it("queues a player's report and records its resolution", async () => {
    expect(
      (await other.client.post("/reports", { username: player.username, reason: "SPAM" })).status,
    ).toBe(201);
    const queue = pageEnvelope(adminReportSchema).parse(
      await (await moderator.client.get("/admin/reports?reason=SPAM&pageSize=100")).json(),
    );
    const report = queue.data.find((item) => item.target.user?.username === player.username);
    expect(report).toMatchObject({
      status: "OPEN",
      target: { type: "USER", label: `@${player.username}` },
      reporter: { username: other.username },
    });
    if (!report) throw new Error("report missing");

    const resolveUrl = `/admin/reports/${report.id}/resolve`;
    // Only result reports can invalidate a result.
    expect(
      (await moderator.client.post(resolveUrl, { status: "RESOLVED", invalidateResult: true }))
        .status,
    ).toBe(400);
    const resolved = await data(
      await moderator.client.post(resolveUrl, { status: "DISMISSED", note: "not spam" }),
      adminReportSchema,
    );
    expect(resolved).toMatchObject({
      status: "DISMISSED",
      resolutionNote: "not spam",
      resolvedBy: { username: moderator.username },
    });
    await prisma.reportedContent.deleteMany({ where: { id: report.id } });
  });
});

describe("challenges", () => {
  const setup = { mode: "time", seconds: 60, language: "en" };
  const body = (startsOn: string, period = "DAILY") => ({
    period,
    startsOn,
    title: `Sixty seconds ${run}`,
    description: "Type for a minute.",
    languageCode: "en",
    setup,
    criteria: { minWpm: 40, minAccuracy: 95 },
  });

  it("creates one per day, validates weeks and deletes unattempted ones", async () => {
    // A date far in the future that no real challenge will use.
    const startsOn = `2091-0${String(1 + (parseInt(run.slice(0, 2), 16) % 9))}-1${run.charCodeAt(0) % 9}`;
    const created = await data(
      await admin.client.post("/admin/challenges", body(startsOn)),
      adminChallengeSchema,
    );
    expect(created).toMatchObject({ startsOn, attempts: 0, xpReward: 50 });
    expect((await admin.client.post("/admin/challenges", body(startsOn))).status).toBe(409);
    // 2091-01-02 is a Tuesday.
    expect(
      await code(await admin.client.post("/admin/challenges", body("2091-01-02", "WEEKLY"))),
    ).toBe("VALIDATION_FAILED");
    expect(
      await code(
        await admin.client.post("/admin/challenges", {
          ...body(startsOn),
          setup: { mode: "custom" },
        }),
      ),
    ).toBe("VALIDATION_FAILED");
    expect((await admin.client.delete(`/admin/challenges/${created.id}`)).status).toBe(204);
  });
});

describe("settings and achievements", () => {
  it("updates the announcement with a reason and audits it", async () => {
    const before = await data(await admin.client.get("/admin/settings"), platformSettingsSchema);
    expect((await admin.client.patch("/admin/settings", { announcement: "Hi" })).status).toBe(422);
    const after = await data(
      await admin.client.patch("/admin/settings", {
        announcement: `Maintenance tonight ${run}`,
        reason: "planned",
      }),
      platformSettingsSchema,
    );
    expect(after.announcement).toBe(`Maintenance tonight ${run}`);
    const publicView = await data(
      await new TestClient(server.baseUrl).get("/platform"),
      platformSettingsSchema,
    );
    expect(publicView.announcement).toBe(after.announcement);
    await admin.client.patch("/admin/settings", {
      announcement: before.announcement,
      reason: "restore",
    });
  });

  it("retires an achievement and brings it back", async () => {
    const list = await data(
      await admin.client.get("/admin/achievements"),
      z.array(z.object({ id: z.uuid(), code: z.string(), isActive: z.boolean() })),
    );
    const target = list.find((item) => item.code === "TESTS_100");
    if (!target) throw new Error("catalogue not synced");
    const url = `/admin/achievements/${target.id}`;
    expect((await admin.client.patch(url, { isActive: false })).status).toBe(200);
    const visible = await data(
      await new TestClient(server.baseUrl).get("/achievements"),
      z.array(z.object({ code: z.string() })),
    );
    expect(visible.map((item) => item.code)).not.toContain("TESTS_100");
    expect((await admin.client.patch(url, { isActive: true })).status).toBe(200);
    expect((await admin.client.patch(url, {})).status).toBe(422);
  });
});
