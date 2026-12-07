import { randomUUID } from "node:crypto";

import express from "express";
import { rateLimit } from "express-rate-limit";
import { createClient } from "redis";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { startTestServer, type TestServer } from "../test/http.js";
import { redisRateLimitStore } from "./rate-limit-store.js";

/**
 * Two API instances sharing rate limits through Redis. Runs against TEST_REDIS_URL (default:
 * the docker-compose Redis on localhost) and is skipped when no Redis is reachable.
 */
const url = process.env.TEST_REDIS_URL ?? "redis://localhost:6379";
const redis = createClient({ url, socket: { reconnectStrategy: false, connectTimeout: 1000 } });
const available = await redis.connect().then(
  () => true,
  () => false,
);

describe.skipIf(!available)("Redis rate-limit store", () => {
  const name = `test-${randomUUID().slice(0, 8)}`;
  const servers: TestServer[] = [];

  function instance() {
    const app = express();
    app.use(
      rateLimit({
        windowMs: 60_000,
        limit: 3,
        keyGenerator: () => "same-client",
        store: redisRateLimitStore(redis, name),
      }),
    );
    app.get("/", (_req, res) => {
      res.send("ok");
    });
    return startTestServer(app);
  }

  beforeAll(async () => {
    servers.push(await instance(), await instance());
  });

  afterAll(async () => {
    await Promise.all(servers.map((server) => server.close()));
    for await (const keys of redis.scanIterator({ MATCH: `tl:rl:${name}:*` })) {
      if (keys.length > 0) await redis.del(keys);
    }
    await redis.close();
  });

  it("counts requests across instances", async () => {
    const [a, b] = servers as [TestServer, TestServer];
    const statuses = [];
    for (const server of [a, b, a, b]) {
      statuses.push((await fetch(server.baseUrl)).status);
    }
    expect(statuses).toEqual([200, 200, 200, 429]);
  });
});

if (!available) await redis.close().catch(() => undefined);
