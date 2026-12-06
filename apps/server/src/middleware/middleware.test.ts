import { apiErrorSchema, type ErrorCode } from "@typinglab/shared";
import express, { type Express } from "express";
import { afterEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { signAccessToken } from "../modules/auth/auth.tokens.js";
import { startTestServer, type TestServer } from "../test/http.js";
import { handle } from "../utils/http/handler.js";
import { toPage } from "../utils/http/pagination.js";
import { authenticate, requireAuth, requireRole } from "./authenticate.js";
import { errorHandler } from "./error-handler.js";
import { createRateLimiter } from "./rate-limit.js";
import { requestContext } from "./request-context.js";

const USER_ID = "0193a000-0000-7000-8000-000000000001";

let server: TestServer | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

/** Mounts routes between the real request-context/auth middleware and the error handler. */
async function serve(register: (app: Express) => void): Promise<string> {
  const app = express();
  app.use(requestContext);
  app.use(express.json({ limit: "1kb" }));
  app.use(authenticate);
  register(app);
  app.use(errorHandler);
  server = await startTestServer(app);
  return server.baseUrl;
}

async function errorCode(response: Response): Promise<ErrorCode> {
  return apiErrorSchema.parse(await response.json()).error.code;
}

const bearer = async (role: "USER" | "ADMIN" = "USER") => ({
  authorization: `Bearer ${await signAccessToken({ userId: USER_ID, role })}`,
});

describe("handle()", () => {
  const spec = {
    params: z.object({ id: z.uuid() }),
    query: z.object({ limit: z.coerce.number().int().max(10).default(5) }),
    body: z.object({ name: z.string().min(1) }),
  };

  it("passes parsed, coerced input and wraps the result in { data }", async () => {
    const url = await serve((app) =>
      app.post(
        "/things/:id",
        handle({ ...spec, status: 201 }, ({ params, query, body }) => ({ params, query, body })),
      ),
    );
    const response = await fetch(`${url}/things/${USER_ID}?limit=7`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "x" }),
    });
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      data: { params: { id: USER_ID }, query: { limit: 7 }, body: { name: "x" } },
    });
  });

  it("reports every invalid field with its location", async () => {
    const url = await serve((app) =>
      app.post(
        "/things/:id",
        handle(spec, () => "unreachable"),
      ),
    );
    const response = await fetch(`${url}/things/nope?limit=99`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({}),
    });
    expect(response.status).toBe(422);
    const { error } = apiErrorSchema.parse(await response.json());
    expect(error.code).toBe("VALIDATION_FAILED");
    expect((error.details as { path: string }[]).map((issue) => issue.path)).toEqual([
      "params.id",
      "query.limit",
      "body.name",
    ]);
  });

  it("serialises pages as { data, meta.pagination } and undefined as 204", async () => {
    const url = await serve((app) => {
      app.get(
        "/page",
        handle({}, () => toPage([1, 2], 12, { page: 2, pageSize: 2 })),
      );
      app.delete(
        "/thing",
        handle({}, () => undefined),
      );
    });
    expect(await (await fetch(`${url}/page`)).json()).toEqual({
      data: [1, 2],
      meta: { pagination: { page: 2, pageSize: 2, totalItems: 12, totalPages: 6 } },
    });
    const deleted = await fetch(`${url}/thing`, { method: "DELETE" });
    expect(deleted.status).toBe(204);
    expect(await deleted.text()).toBe("");
  });

  it("enforces auth: 'required' and exposes the auth context", async () => {
    const url = await serve((app) =>
      app.get(
        "/me",
        handle({ auth: "required" }, ({ auth }) => auth.userId),
      ),
    );
    expect(await errorCode(await fetch(`${url}/me`))).toBe("UNAUTHORIZED");
    const ok = await fetch(`${url}/me`, { headers: await bearer() });
    expect(await ok.json()).toEqual({ data: USER_ID });
  });
});

describe("authentication middleware", () => {
  const routes = (app: Express) => {
    app.get("/public", (req, res) => {
      res.json({ data: req.auth?.userId ?? null });
    });
    app.get("/private", requireAuth, (_req, res) => {
      res.json({ data: "ok" });
    });
    app.get("/admin", requireRole("ADMIN"), (_req, res) => {
      res.json({ data: "ok" });
    });
  };

  it("reads the token from the Authorization header or the cookie", async () => {
    const url = await serve(routes);
    const token = await signAccessToken({ userId: USER_ID, role: "USER" });
    for (const headers of [
      { authorization: `Bearer ${token}` },
      { cookie: `tl_access=${token}` },
    ]) {
      expect(await (await fetch(`${url}/public`, { headers })).json()).toEqual({ data: USER_ID });
    }
  });

  it("lets a bad token through public routes but rejects it on protected ones", async () => {
    const url = await serve(routes);
    const headers = { authorization: "Bearer forged.token.value" };
    expect((await fetch(`${url}/public`, { headers })).status).toBe(200);
    const response = await fetch(`${url}/private`, { headers });
    expect(response.status).toBe(401);
    expect(await errorCode(response)).toBe("UNAUTHORIZED");
  });

  it("returns 401 for anonymous and 403 for the wrong role", async () => {
    const url = await serve(routes);
    expect((await fetch(`${url}/admin`)).status).toBe(401);
    const forbidden = await fetch(`${url}/admin`, { headers: await bearer("USER") });
    expect(forbidden.status).toBe(403);
    expect(await errorCode(forbidden)).toBe("FORBIDDEN");
    expect((await fetch(`${url}/admin`, { headers: await bearer("ADMIN") })).status).toBe(200);
  });
});

describe("error handler", () => {
  it("maps body-parser errors to 400 / 413 and includes the request id", async () => {
    const url = await serve((app) =>
      app.post("/echo", (req, res) => {
        res.json({ data: req.body as unknown });
      }),
    );
    const malformed = await fetch(`${url}/echo`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-request-id": "test-request-1" },
      body: "{oops",
    });
    expect(malformed.status).toBe(400);
    expect(apiErrorSchema.parse(await malformed.json()).error).toMatchObject({
      code: "BAD_REQUEST",
      requestId: "test-request-1",
    });

    const large = await fetch(`${url}/echo`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: "x".repeat(2048) }),
    });
    expect(large.status).toBe(413);
    expect(await errorCode(large)).toBe("PAYLOAD_TOO_LARGE");
  });

  it("turns unexpected errors (including stray ZodErrors) into 500 INTERNAL_ERROR", async () => {
    const url = await serve((app) => {
      app.get("/boom", () => {
        throw new Error("kaboom");
      });
      app.get("/zod", () => {
        z.string().parse(1);
      });
    });
    for (const path of ["/boom", "/zod"]) {
      const response = await fetch(`${url}${path}`);
      expect(response.status).toBe(500);
      expect(await errorCode(response)).toBe("INTERNAL_ERROR");
    }
  });
});

describe("rate limiter", () => {
  it("returns 429 RATE_LIMITED with standard headers once the limit is hit", async () => {
    const url = await serve((app) => {
      app.use(createRateLimiter({ windowMs: 60_000, limit: 2 }));
      app.get("/ping", (_req, res) => {
        res.json({ data: "pong" });
      });
    });
    expect((await fetch(`${url}/ping`)).status).toBe(200);
    expect((await fetch(`${url}/ping`)).status).toBe(200);
    const limited = await fetch(`${url}/ping`);
    expect(limited.status).toBe(429);
    expect(limited.headers.get("ratelimit-policy")).toBeTruthy();
    expect(await errorCode(limited)).toBe("RATE_LIMITED");
  });
});

describe("request context", () => {
  it("echoes a safe incoming request id and replaces an unsafe one", async () => {
    const url = await serve((app) =>
      app.get("/id", (req, res) => {
        res.json({ data: req.id });
      }),
    );
    const kept = await fetch(`${url}/id`, { headers: { "x-request-id": "abc-123-def" } });
    expect(kept.headers.get("x-request-id")).toBe("abc-123-def");
    const replaced = await fetch(`${url}/id`, { headers: { "x-request-id": "<script>" } });
    expect(replaced.headers.get("x-request-id")).toMatch(/^[0-9a-f-]{36}$/);
  });
});
