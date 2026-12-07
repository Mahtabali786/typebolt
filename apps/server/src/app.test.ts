import { randomUUID } from "node:crypto";

import {
  API_PREFIX,
  apiErrorSchema,
  authSessionSchema,
  dataEnvelope,
  healthResponseSchema,
  pageEnvelope,
  ratingBoardSchema,
  speedBoardSchema,
  SOCKET_PATH,
  wordsResponseSchema,
  type ClientToServerEvents,
  type ServerToClientEvents,
} from "@typinglab/shared";
import { io as connect, type Socket } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { signAccessToken } from "./modules/auth/auth.tokens.js";
import { createSocketServer } from "./sockets/index.js";
import { startTestServer, type TestServer } from "./test/http.js";

/**
 * End-to-end tests of the assembled app against the development database
 * (migrated and seeded). They only read, so they are safe to run repeatedly.
 */
let server: TestServer;
const api = (path: string) => `${server.baseUrl}${API_PREFIX}${path}`;
const auth = async (role: "USER" | "ADMIN" = "USER", userId = randomUUID()) => ({
  authorization: `Bearer ${await signAccessToken({ userId, role })}`,
});
const errorCode = async (response: Response) =>
  apiErrorSchema.parse(await response.json()).error.code;

beforeAll(async () => {
  server = await startTestServer(createApp());
  createSocketServer(server.server);
});

afterAll(async () => {
  await server.close();
});

describe("platform", () => {
  it("serves health under the versioned prefix with the database up", async () => {
    const response = await fetch(api("/health"));
    const { data } = dataEnvelope(healthResponseSchema).parse(await response.json());
    expect(data.services.database).toBe("up");
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("reports readiness for load balancers", async () => {
    const response = await fetch(api("/health/ready"));
    expect(response.status).toBe(200);
    const { data } = dataEnvelope(healthResponseSchema).parse(await response.json());
    expect(data.services.database).toBe("up");
    // Tests run without REDIS_URL unless it is set in the environment.
    expect(["up", "disabled"]).toContain(data.services.redis);
  });

  it("sets security headers and a request id", async () => {
    const response = await fetch(api("/health/live"));
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("x-powered-by")).toBeNull();
    expect(response.headers.get("x-request-id")).toBeTruthy();
  });

  it("allows CORS only for configured origins", async () => {
    const allowedOrigin = env.CORS_ORIGINS[0] ?? "";
    const allowed = await fetch(api("/health/live"), { headers: { origin: allowedOrigin } });
    expect(allowed.headers.get("access-control-allow-origin")).toBe(allowedOrigin);
    expect(allowed.headers.get("access-control-allow-credentials")).toBe("true");

    const denied = await fetch(api("/health/live"), {
      headers: { origin: "https://evil.example" },
    });
    expect(denied.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("returns NOT_FOUND for unknown and unversioned routes", async () => {
    for (const url of [api("/nope"), `${server.baseUrl}/api/health`]) {
      const response = await fetch(url);
      expect(response.status).toBe(404);
      expect(await errorCode(response)).toBe("NOT_FOUND");
    }
  });
});

describe("module routes", () => {
  it("GET /typing/words is deterministic for a seed", async () => {
    const url = api("/typing/words?count=20&seed=123");
    const [a, b] = await Promise.all([fetch(url), fetch(url)]);
    const schema = dataEnvelope(wordsResponseSchema);
    const first = schema.parse(await a.json());
    expect(first.data.words).toHaveLength(20);
    expect(first).toEqual(schema.parse(await b.json()));
  });

  it("GET /auth/session reports anonymous and authenticated-but-unknown users as signed out", async () => {
    for (const headers of [{}, await auth()]) {
      const body = dataEnvelope(authSessionSchema).parse(
        await (await fetch(api("/auth/session"), { headers })).json(),
      );
      expect(body.data).toEqual({ authenticated: false, user: null, canRefresh: false });
    }
  });

  it.each([
    "/users/me",
    "/typing/attempts",
    "/analytics/summary",
    "/matchmaking/history",
    "/achievements/me",
    "/admin/audit-logs",
  ])("GET %s requires authentication", async (path) => {
    const response = await fetch(api(path));
    expect(response.status).toBe(401);
    expect(await errorCode(response)).toBe("UNAUTHORIZED");
  });

  it("distinguishes an expired token so clients know to refresh", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now() - 3_600_000);
    const expired = await signAccessToken({ userId: randomUUID(), role: "USER" }, 60);
    vi.useRealTimers();

    const response = await fetch(api("/users/me"), {
      headers: { authorization: `Bearer ${expired}` },
    });
    expect(response.status).toBe(401);
    expect(await errorCode(response)).toBe("TOKEN_EXPIRED");
  });

  it("admin routes trust the stored role, not the token's claim", async () => {
    const response = await fetch(api("/admin/audit-logs"), { headers: await auth("USER") });
    expect(response.status).toBe(403);
    // A token claiming ADMIN for an account that isn't an admin in the database is refused.
    const forged = await fetch(api("/admin/audit-logs"), { headers: await auth("ADMIN") });
    expect(forged.status).toBe(403);
    expect((await fetch(api("/admin/dashboard"))).status).toBe(401);
  });

  it("authenticated list endpoints return pages for a user with no history", async () => {
    const headers = await auth();
    for (const path of ["/typing/attempts?sort=-wpm&mode=TIME,WORDS", "/matchmaking/history"]) {
      const response = await fetch(api(path), { headers });
      expect(response.status).toBe(200);
      expect(pageEnvelope(z.unknown()).parse(await response.json())).toEqual({
        data: [],
        meta: { pagination: { page: 1, pageSize: 20, totalItems: 0, totalPages: 0 } },
      });
    }
    const summary = await (await fetch(api("/analytics/summary?range=7d"), { headers })).json();
    expect(summary).toMatchObject({ data: { range: "7d", tests: 0, averageWpm: null } });
  });

  it("validates list filters and sorting", async () => {
    const response = await fetch(api("/typing/attempts?sort=passwordHash&page=0"), {
      headers: await auth(),
    });
    expect(response.status).toBe(422);
    const { error } = apiErrorSchema.parse(await response.json());
    expect((error.details as { path: string }[]).map((issue) => issue.path).sort()).toEqual([
      "query.page",
      "query.sort",
    ]);
  });

  it("GET /users/me is 404 for a token whose user does not exist", async () => {
    const response = await fetch(api("/users/me"), { headers: await auth() });
    expect(response.status).toBe(404);
  });

  it("public catalogue endpoints respond", async () => {
    for (const path of ["/practice/exercises", "/competitions", "/courses", "/achievements"]) {
      expect((await fetch(api(path))).status).toBe(200);
    }
    expect((await fetch(api("/courses/no-such-course"))).status).toBe(404);
    expect((await fetch(api(`/competitions/${randomUUID()}`))).status).toBe(404);
    expect((await fetch(api("/competitions/not-a-uuid"))).status).toBe(422);
  });

  it("GET /leaderboards/rating returns the current season's board", async () => {
    const response = await fetch(api("/leaderboards/rating"));
    expect(response.status).toBe(200);
    expect(dataEnvelope(ratingBoardSchema).parse(await response.json()).data.me).toBeNull();
    expect((await fetch(api("/leaderboards/rating?season=9999"))).status).toBe(404);
  });

  it("GET /leaderboards/speed filters by period, mode and length; friends need sign-in", async () => {
    const response = await fetch(api("/leaderboards/speed?period=week&mode=words&length=25"));
    expect(response.status).toBe(200);
    const { data } = dataEnvelope(speedBoardSchema).parse(await response.json());
    expect(data.from).not.toBeNull();
    expect((await fetch(api("/leaderboards/speed?mode=time&length=25"))).status).toBe(422);
    expect((await fetch(api("/leaderboards/speed?scope=friends"))).status).toBe(401);
  });
});

describe("Socket.IO", () => {
  it("answers time:ping with the server clock", async () => {
    const socket: Socket<ServerToClientEvents, ClientToServerEvents> = connect(server.baseUrl, {
      path: SOCKET_PATH,
      transports: ["websocket"],
    });
    try {
      await new Promise<void>((resolve) => {
        socket.once("connect", resolve);
      });
      const clientSentAt = Date.now();
      const pong = await socket.emitWithAck("time:ping", { clientSentAt });
      expect(pong.clientSentAt).toBe(clientSentAt);
      expect(Math.abs(pong.serverTime - Date.now())).toBeLessThan(1000);
    } finally {
      socket.disconnect();
    }
  });

  it("ignores malformed pings without dropping the connection", async () => {
    const socket: Socket<ServerToClientEvents, ClientToServerEvents> = connect(server.baseUrl, {
      path: SOCKET_PATH,
      transports: ["websocket"],
    });
    // Raw emits: these payloads break the typed contract on purpose.
    const raw = socket as unknown as { emit: (event: string, ...args: unknown[]) => void };
    try {
      await new Promise<void>((resolve) => {
        socket.once("connect", resolve);
      });
      raw.emit("time:ping", null, () => undefined);
      raw.emit("time:ping", { clientSentAt: "soon" }, () => undefined);
      raw.emit("time:ping", { clientSentAt: 1 });
      const pong = await socket.emitWithAck("time:ping", { clientSentAt: 7 });
      expect(pong.clientSentAt).toBe(7);
      expect(socket.connected).toBe(true);
    } finally {
      socket.disconnect();
    }
  });
});
