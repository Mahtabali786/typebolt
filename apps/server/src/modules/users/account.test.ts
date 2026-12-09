import { randomUUID } from "node:crypto";

import {
  apiErrorSchema,
  DEFAULT_TYPING_DISPLAY,
  MOTION_PRESET_SETTINGS,
  type UserSettings,
} from "@typinglab/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createApp } from "../../app.js";
import { prisma } from "../../services/database.js";
import { TestClient } from "../../test/client.js";
import { startTestServer, type TestServer } from "../../test/http.js";

let server: TestServer;
const run = randomUUID().slice(0, 8);
const createdEmails: string[] = [];

async function signedInUser(label: string) {
  const username = `a_${run}_${label}`.slice(0, 24);
  const email = `${username}@example.test`;
  createdEmails.push(email);
  const browser = await new TestClient(server.baseUrl).prime();
  const response = await browser.post("/auth/register", {
    email,
    username,
    password: "correct horse battery",
  });
  expect(response.status).toBe(201);
  return { username, email, browser };
}

async function errorPaths(response: Response): Promise<string[]> {
  const { error } = apiErrorSchema.parse(await response.json());
  return ((error.details ?? []) as { path: string }[]).map((issue) => issue.path).sort();
}

/** A structurally valid PNG with a metadata chunk that must be stripped. */
function pngWithMetadata(): Buffer {
  const chunk = (type: string, data: Buffer) => {
    const header = Buffer.alloc(8);
    header.writeUInt32BE(data.length, 0);
    header.write(type, 4, "ascii");
    return Buffer.concat([header, data, Buffer.alloc(4)]);
  };
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", Buffer.alloc(13, 1)),
    chunk("tEXt", Buffer.from("GPSLatitude\u000031.5204")),
    chunk("IDAT", Buffer.from("pixels")),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

beforeAll(async () => {
  server = await startTestServer(createApp());
});

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { in: createdEmails } } });
  await server.close();
});

describe("current user", () => {
  it("returns the private account view to its owner only", async () => {
    const { email, browser } = await signedInUser("me");
    const me = (await (await browser.get("/users/me")).json()) as { data: Record<string, unknown> };
    expect(me.data).toMatchObject({ email, emailVerified: false, hasPassword: true });
    expect(me.data).not.toHaveProperty("passwordHash");
    expect((await fetch(`${server.baseUrl}/api/v1/users/me`)).status).toBe(401);
  });
});

describe("profile", () => {
  it("updates allowed fields, normalising input", async () => {
    const { browser } = await signedInUser("profile");
    const response = await browser.patch("/users/me/profile", {
      displayName: "  Maya Khan  ",
      bio: "Typing every day.",
      countryCode: "pk",
      location: "",
      visibility: "FRIENDS",
    });
    expect(response.status).toBe(200);
    expect(((await response.json()) as { data: { profile: unknown } }).data.profile).toMatchObject({
      displayName: "Maya Khan",
      countryCode: "PK",
      location: null,
      visibility: "FRIENDS",
    });
  });

  it("rejects unknown fields, empty patches and invalid values", async () => {
    const { browser } = await signedInUser("badprof");
    expect(await errorPaths(await browser.patch("/users/me/profile", { role: "ADMIN" }))).toEqual([
      "body",
    ]);
    expect((await browser.patch("/users/me/profile", {})).status).toBe(422);
    expect(
      await errorPaths(
        await browser.patch("/users/me/profile", { displayName: "", countryCode: "PAK" }),
      ),
    ).toEqual(["body.countryCode", "body.displayName"]);
  });
});

describe("public profile privacy", () => {
  it("never exposes the email and honours visibility", async () => {
    const { username, browser: owner } = await signedInUser("priv");
    const { browser: stranger } = await signedInUser("stranger");

    const publicView = (await (await stranger.get(`/users/${username}`)).json()) as {
      data: Record<string, unknown>;
    };
    expect(publicView.data.username).toBe(username);
    expect(publicView.data).not.toHaveProperty("email");

    await owner.patch("/users/me/profile", { visibility: "PRIVATE" });
    expect((await stranger.get(`/users/${username}`)).status).toBe(404);
    expect((await fetch(`${server.baseUrl}/api/v1/users/${username}`)).status).toBe(404);
    expect((await owner.get(`/users/${username}`)).status).toBe(200);
  });
});

describe("typing settings and preferences", () => {
  it("reads defaults and applies partial updates", async () => {
    const { browser } = await signedInUser("settings");
    const defaults = (await (await browser.get("/users/me/settings")).json()) as {
      data: Record<string, unknown>;
    };
    expect(defaults.data).toMatchObject({ defaultMode: "TIME", keyboardLayout: "qwerty-us" });

    const updated = await browser.patch("/users/me/settings", {
      defaultDurationSeconds: 60,
      caretStyle: "BLOCK",
      keyboardLayout: "dvorak",
      boardMode: "HEAT",
    });
    expect(((await updated.json()) as { data: unknown }).data).toMatchObject({
      defaultDurationSeconds: 60,
      caretStyle: "BLOCK",
      keyboardLayout: "dvorak",
      stopOnError: false,
    });

    expect(
      await errorPaths(
        await browser.patch("/users/me/settings", {
          defaultDurationSeconds: 1,
          keyboardLayout: "klingon",
        }),
      ),
    ).toEqual(["body.defaultDurationSeconds", "body.keyboardLayout"]);
  });

  it("merges display changes into the stored document and repairs bad data", async () => {
    const { browser, username } = await signedInUser("display");
    const read = async () =>
      ((await (await browser.get("/users/me/settings")).json()) as { data: UserSettings }).data;
    expect((await read()).display).toEqual(DEFAULT_TYPING_DISPLAY);

    // Two partial changes, as two tabs would send them: both survive.
    await browser.patch("/users/me/settings", { display: { theme: "ocean", fontSize: 30 } });
    await browser.patch("/users/me/settings", { display: { motion: "calm" }, caretStyle: "OFF" });
    const merged = await read();
    expect(merged.caretStyle).toBe("OFF");
    // No animation choices were saved, so they follow the chosen preset (Calm).
    expect(merged.display).toEqual({
      ...DEFAULT_TYPING_DISPLAY,
      ...MOTION_PRESET_SETTINGS.calm.custom,
      theme: "ocean",
      fontSize: 30,
      motion: "calm",
    });

    expect(
      await errorPaths(
        await browser.patch("/users/me/settings", {
          display: { fontSize: 99, accent: "blue", glitter: true },
        }),
      ),
    ).toEqual(
      expect.arrayContaining(["body.display.fontSize", "body.display.accent", "body.display"]),
    );

    // A stored document from an older or broken version is repaired on read, never trusted.
    await prisma.$executeRaw`
      UPDATE user_settings SET display = '{"theme":"plaid","fontSize":28,"old":1}'::jsonb
      WHERE user_id = (SELECT id FROM users WHERE username = ${username})`;
    expect((await read()).display).toEqual({ ...DEFAULT_TYPING_DISPLAY, fontSize: 28 });
  });

  it("validates time zones and privacy toggles", async () => {
    const { browser } = await signedInUser("prefs");
    const ok = await browser.patch("/users/me/preferences", {
      theme: "DARK",
      timeZone: "Asia/Karachi",
      showOnLeaderboards: false,
    });
    expect(((await ok.json()) as { data: unknown }).data).toMatchObject({
      theme: "DARK",
      timeZone: "Asia/Karachi",
      showOnLeaderboards: false,
    });
    expect(
      await errorPaths(await browser.patch("/users/me/preferences", { timeZone: "Mars/Olympus" })),
    ).toEqual(["body.timeZone"]);
  });
});

describe("avatars", () => {
  it("stores a validated image without metadata and serves it safely", async () => {
    const { browser } = await signedInUser("avatar");
    const upload = await browser.request("PUT", "/users/me/avatar", {
      body: pngWithMetadata(),
      headers: { "content-type": "image/png" },
    });
    expect(upload.status).toBe(200);
    const avatarUrl = ((await upload.json()) as { data: { profile: { avatarUrl: string } } }).data
      .profile.avatarUrl;
    expect(avatarUrl).toMatch(/^\/api\/v1\/avatars\/.+\.png$/);

    const image = await fetch(`${server.baseUrl}${avatarUrl}`);
    expect(image.status).toBe(200);
    expect(image.headers.get("content-type")).toBe("image/png");
    expect(image.headers.get("x-content-type-options")).toBe("nosniff");
    expect(image.headers.get("content-security-policy")).toContain("default-src 'none'");
    const bytes = Buffer.from(await image.arrayBuffer());
    expect(bytes.includes(Buffer.from("GPSLatitude"))).toBe(false);
    expect(bytes.includes(Buffer.from("pixels"))).toBe(true);

    const removed = await browser.request("DELETE", "/users/me/avatar");
    expect(
      ((await removed.json()) as { data: { profile: { avatarUrl: null } } }).data.profile.avatarUrl,
    ).toBeNull();
    expect((await fetch(`${server.baseUrl}${avatarUrl}`)).status).toBe(404);
  });

  it("rejects disguised, unsupported and oversized files", async () => {
    const { browser } = await signedInUser("badavatar");
    const put = (body: Buffer, contentType: string) =>
      browser.request("PUT", "/users/me/avatar", {
        body,
        headers: { "content-type": contentType },
      });

    expect((await put(pngWithMetadata(), "image/jpeg")).status).toBe(415);
    expect((await put(Buffer.from("<svg onload='alert(1)'/>"), "image/png")).status).toBe(415);
    expect((await put(Buffer.from("<svg/>"), "image/svg+xml")).status).toBe(415);
    expect((await put(Buffer.alloc(1024 * 1024 + 1), "image/png")).status).toBe(413);
  });

  it("refuses path traversal and unknown files", async () => {
    for (const name of ["..%2F..%2Fpackage.json", "not-an-avatar.png"]) {
      expect((await fetch(`${server.baseUrl}/api/v1/avatars/${name}`)).status).toBe(404);
    }
  });
});
