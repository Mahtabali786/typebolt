import { beforeEach, describe, expect, it, vi } from "vitest";

import { MatchmakingService, type QueueBroadcaster } from "./race.matchmaking.js";
import type { RaceService } from "./race.service.js";

/**
 * The matching pass awaits the database (blocked pairs, race creation) between reading the
 * queue and acting on it. These tests hold those awaits open and cancel a search meanwhile.
 */

const hold = vi.hoisted(() => ({ blocked: null as Promise<void> | null, everyone: false }));
const recordMatchmaking = vi.hoisted(() =>
  vi.fn((record: { userId: string; outcome: string }) => Promise.resolve(record)),
);

vi.mock("../social/social.service.js", () => ({
  blockedPairKeys: async (ids: string[]) => {
    await hold.blocked;
    // `everyone`: every pair has blocked each other, so no pass can match anyone.
    const keys = ids.flatMap((a) => ids.filter((b) => a < b).map((b) => `${a}:${b}`));
    return new Set(hold.everyone ? keys : []);
  },
}));
vi.mock("../platform/platform.service.js", () => ({
  getPlatformSettings: () => Promise.resolve({ matchmakingEnabled: true }),
}));
vi.mock("./race.repository.js", () => ({
  raceRepository: {
    recentSkill: () => Promise.resolve(null),
    findProfile: () => Promise.resolve({ guest: false }),
    recordMatchmaking,
  },
}));

function gate() {
  let open: () => void = () => undefined;
  const promise = new Promise<void>((resolve) => {
    open = resolve;
  });
  return {
    promise,
    open: () => {
      open();
    },
  };
}

function setup(
  createMatch: (userIds: string[]) => Promise<{ code: string; competitionId: string }>,
) {
  const race = { isBusy: () => false, createMatch: vi.fn(createMatch) };
  const matched = vi.fn<QueueBroadcaster["matched"]>();
  const broadcast: QueueBroadcaster = { status: vi.fn(), matched, ended: vi.fn() };
  // A long beat: the test drives every pass itself.
  const service = new MatchmakingService(race as unknown as RaceService, broadcast, {
    tickMs: 3_600_000,
  });
  return { race, matched, service };
}

/** Queues players without the join-time passes matching them. */
async function queueQuietly(service: MatchmakingService, ids: string[]) {
  hold.everyone = true;
  for (const id of ids) await service.join(id, "en");
  // Let the last join's pass finish before matching is allowed again.
  await new Promise((resolve) => setTimeout(resolve, 0));
  hold.everyone = false;
}

const outcomes = (userId: string) =>
  recordMatchmaking.mock.calls
    .map(([record]) => record)
    .filter((record) => record.userId === userId)
    .map((record) => record.outcome);

beforeEach(() => {
  hold.blocked = null;
  hold.everyone = false;
  recordMatchmaking.mockClear();
});

describe("matchmaking while a pass is in flight", () => {
  it("doesn't match a player who cancels while the pass loads blocked pairs", async () => {
    const { race, matched, service } = setup(() =>
      Promise.resolve({ code: "ROOM01", competitionId: "c1" }),
    );
    await queueQuietly(service, ["a", "b"]);

    // Both are queued; the pass holds on blocked pairs while "b" cancels.
    const loading = gate();
    hold.blocked = loading.promise;
    const pass = service.tick();
    await service.leave("b");
    loading.open();
    await pass;

    expect(race.createMatch).not.toHaveBeenCalledWith(expect.arrayContaining(["b"]), "en");
    expect(matched).not.toHaveBeenCalledWith("b", expect.anything());
    expect(outcomes("b")).toEqual(["CANCELLED"]);
    expect(service.isQueued("a")).toBe(true);
  });

  it("doesn't start a later group when one of its players cancels during an earlier one", async () => {
    const creating = gate();
    let calls = 0;
    const { race, service } = setup(async () => {
      calls++;
      if (calls === 1) await creating.promise;
      return { code: `ROOM0${String(calls)}`, competitionId: `c${String(calls)}` };
    });
    await queueQuietly(service, ["p1", "p2", "p3", "p4", "p5", "p6"]);

    // Two groups form (four, then two); the first race is slow to create.
    const pass = service.tick();
    await vi.waitFor(() => {
      expect(race.createMatch).toHaveBeenCalledTimes(1);
    });
    const second = ["p1", "p2", "p3", "p4", "p5", "p6"].filter(
      (id) => !race.createMatch.mock.calls[0]?.[0].includes(id),
    );
    const quitter = second[0] ?? "";
    await service.leave(quitter);
    creating.open();
    await pass;

    expect(race.createMatch).toHaveBeenCalledTimes(1);
    expect(outcomes(quitter)).toEqual(["CANCELLED"]);
    // The other player of that group keeps searching.
    expect(service.isQueued(second[1] ?? "")).toBe(true);
  });
});
