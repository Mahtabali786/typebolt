import { randomUUID } from "node:crypto";

import {
  dataEnvelope,
  friendRequestSchema,
  friendSchema,
  profileOverviewSchema,
} from "@typinglab/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { createApp } from "../../app.js";
import { prisma } from "../../services/database.js";
import { TestClient } from "../../test/client.js";
import { startTestServer, type TestServer } from "../../test/http.js";
import { blockedPairKeys } from "./social.service.js";

let server: TestServer;
const run = randomUUID().slice(0, 8);
const createdEmails: string[] = [];

interface Person {
  username: string;
  browser: TestClient;
}

async function person(label: string): Promise<Person> {
  const username = `s_${run}_${label}`.slice(0, 24);
  const email = `${username}@example.test`;
  createdEmails.push(email);
  const browser = await new TestClient(server.baseUrl).prime();
  const response = await browser.post("/auth/register", {
    email,
    username,
    password: "correct horse battery",
  });
  expect(response.status).toBe(201);
  return { username, browser };
}

async function data<T extends z.ZodType>(response: Response, schema: T): Promise<z.output<T>> {
  const body = dataEnvelope(schema).parse(await response.json()) as { data: z.output<T> };
  return body.data;
}

const relationship = async (viewer: Person, other: Person) => {
  const response = await viewer.browser.get(`/users/${other.username}/overview`);
  return response.status === 200
    ? (await data(response, profileOverviewSchema)).relationship
    : response.status;
};

let ana: Person;
let ben: Person;
let cal: Person;

beforeAll(async () => {
  server = await startTestServer(createApp());
  [ana, ben, cal] = await Promise.all([person("ana"), person("ben"), person("cal")]);
});

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { in: createdEmails } } });
  await server.close();
});

describe("friends", () => {
  it("sends, lists and accepts a request", async () => {
    const sent = await ana.browser.post("/friends/requests", { username: ben.username });
    expect(await data(sent, z.object({ relationship: z.string() }))).toEqual({
      relationship: "request_sent",
    });
    // Sending again changes nothing.
    await ana.browser.post("/friends/requests", { username: ben.username });

    const incoming = await data(
      await ben.browser.get("/friends/requests"),
      z.array(friendRequestSchema),
    );
    expect(incoming).toEqual([
      expect.objectContaining({ username: ana.username, direction: "incoming" }),
    ]);
    expect(await relationship(ben, ana)).toBe("request_received");

    const accepted = await ben.browser.post(`/friends/requests/${ana.username}/accept`);
    expect(accepted.status).toBe(204);
    const friends = await data(await ana.browser.get("/friends"), z.array(friendSchema));
    expect(friends.map((friend) => friend.username)).toEqual([ben.username]);
    expect(await relationship(ana, ben)).toBe("friends");
  });

  it("accepts a crossing request instead of creating a second one", async () => {
    await cal.browser.post("/friends/requests", { username: ana.username });
    const reply = await ana.browser.post("/friends/requests", { username: cal.username });
    expect(await data(reply, z.object({ relationship: z.string() }))).toEqual({
      relationship: "friends",
    });
    await ana.browser.delete(`/friends/${cal.username}`);
    expect(await relationship(ana, cal)).toBe("none");
  });

  it("respects the recipient's preference and rejects requests to yourself", async () => {
    await cal.browser.patch("/users/me/preferences", { allowFriendRequests: false });
    expect((await ana.browser.post("/friends/requests", { username: cal.username })).status).toBe(
      403,
    );
    await cal.browser.patch("/users/me/preferences", { allowFriendRequests: true });
    expect((await ana.browser.post("/friends/requests", { username: ana.username })).status).toBe(
      400,
    );
  });
});

describe("blocking", () => {
  it("replaces the friendship, hides profiles both ways and refuses requests", async () => {
    expect((await ana.browser.post("/blocks", { username: ben.username })).status).toBe(204);
    expect(await relationship(ana, ben)).toBe(404);
    expect(await relationship(ben, ana)).toBe(404);
    expect(await data(await ana.browser.get("/friends"), z.array(friendSchema))).toEqual([]);
    expect((await ben.browser.post("/friends/requests", { username: ana.username })).status).toBe(
      404,
    );

    const ids = await prisma.user.findMany({
      where: { username: { in: [ana.username, ben.username, cal.username] } },
      select: { id: true },
    });
    expect((await blockedPairKeys(ids.map((user) => user.id))).size).toBe(1);

    // Only the blocker can lift it.
    expect((await ben.browser.delete(`/blocks/${ana.username}`)).status).toBe(404);
    expect((await ana.browser.delete(`/blocks/${ben.username}`)).status).toBe(204);
    expect(await relationship(ben, ana)).toBe("none");
  });
});

describe("reports", () => {
  it("files one open report per target", async () => {
    const body = { username: cal.username, reason: "SPAM", details: "test report" };
    expect((await ana.browser.post("/reports", body)).status).toBe(201);
    expect((await ana.browser.post("/reports", body)).status).toBe(201);
    const cal_ = await prisma.user.findUniqueOrThrow({ where: { username: cal.username } });
    const reports = await prisma.reportedContent.findMany({
      where: { targetType: "USER", targetId: cal_.id },
    });
    expect(reports).toHaveLength(1);
    await prisma.reportedContent.deleteMany({ where: { targetId: cal_.id } });
  });

  it("rejects a result that isn't the reported user's", async () => {
    const response = await ana.browser.post("/reports", {
      username: cal.username,
      reason: "CHEATING",
      attemptId: randomUUID(),
    });
    expect(response.status).toBe(404);
  });
});

describe("profiles", () => {
  it("returns an overview and race history for a public profile", async () => {
    const overview = await data(
      await new TestClient(server.baseUrl).get(`/users/${cal.username}/overview`),
      profileOverviewSchema,
    );
    expect(overview.relationship).toBe("none");
    expect(overview.stats.testsCompleted).toBe(0);
    const races = await ana.browser.get(`/users/${cal.username}/races`);
    expect(races.status).toBe(200);
  });
});
