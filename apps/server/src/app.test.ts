import { once } from "node:events";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";

import {
  apiErrorSchema,
  healthResponseSchema,
  SOCKET_PATH,
  wordsResponseSchema,
  type ClientToServerEvents,
  type ServerToClientEvents,
} from "@typinglab/shared";
import { io as connect, type Socket } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createApp } from "./app.js";
import { createSocketServer } from "./sockets/index.js";

let server: Server;
let baseUrl: string;

beforeAll(async () => {
  server = createServer(createApp());
  createSocketServer(server);
  server.listen(0);
  await once(server, "listening");
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
  server.close();
});

describe("REST API", () => {
  it("GET /api/health returns a valid health report", async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.status).toBe(200);
    expect(healthResponseSchema.safeParse(await res.json()).success).toBe(true);
  });

  it("GET /api/typing/words is deterministic for a seed", async () => {
    const url = `${baseUrl}/api/typing/words?count=20&seed=123`;
    const [a, b] = await Promise.all([fetch(url), fetch(url)]);
    const first = wordsResponseSchema.parse(await a.json());
    const second = wordsResponseSchema.parse(await b.json());
    expect(first.words).toHaveLength(20);
    expect(first).toEqual(second);
  });

  it("rejects invalid query parameters with VALIDATION_FAILED", async () => {
    const res = await fetch(`${baseUrl}/api/typing/words?count=0`);
    expect(res.status).toBe(422);
    expect(apiErrorSchema.parse(await res.json()).error.code).toBe("VALIDATION_FAILED");
  });

  it("returns NOT_FOUND for unknown routes", async () => {
    const res = await fetch(`${baseUrl}/api/nope`);
    expect(res.status).toBe(404);
    expect(apiErrorSchema.parse(await res.json()).error.code).toBe("NOT_FOUND");
  });
});

describe("Socket.IO", () => {
  it("answers time:ping with the server clock", async () => {
    const socket: Socket<ServerToClientEvents, ClientToServerEvents> = connect(baseUrl, {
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
});
