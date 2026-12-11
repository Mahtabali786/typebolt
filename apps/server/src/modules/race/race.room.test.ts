import { raceSettingsSchema } from "@typinglab/shared";
import { describe, expect, it } from "vitest";

import { SocketError } from "../../sockets/events.js";
import { RaceRoom, type PlayerProfile } from "./race.room.js";

const profile = (name: string): PlayerProfile => ({
  userId: `id-${name}`,
  username: name,
  displayName: name,
  avatarUrl: null,
  guest: false,
  character: "runner",
  skin: "classic",
  effect: "particle-dissolve",
});

const room = (maxPlayers = 3) =>
  new RaceRoom(
    "ABCDEF",
    "c",
    "PRIVATE",
    maxPlayers,
    raceSettingsSchema.parse({}),
    profile("host"),
    0,
  );

describe("RaceRoom", () => {
  it("is READY only when at least two players are all ready", () => {
    const r = room();
    r.setReady("id-host", true, 1);
    expect(r.syncReadiness(1)).toBe(false);
    r.addPlayer(profile("bob"), 2);
    r.setReady("id-bob", true, 3);
    expect(r.syncReadiness(3)).toBe(true);
    expect(r.state).toBe("READY");
    r.setReady("id-bob", false, 4);
    r.syncReadiness(4);
    expect(r.state).toBe("WAITING");
  });

  it("enforces the player limit and closes the door once the countdown starts", () => {
    const r = room(2);
    r.addPlayer(profile("bob"), 1);
    expect(() => r.addPlayer(profile("eve"), 2)).toThrow(SocketError);
    r.setReady("id-host", true, 3);
    r.setReady("id-bob", true, 3);
    r.syncReadiness(3);
    r.moveTo("COUNTDOWN", 4);
    r.removePlayer("id-bob", 5);
    expect(() => r.addPlayer(profile("eve"), 6)).toThrow(/already started/);
  });

  it("can start with two players present, ready or not", () => {
    const r = room();
    expect(r.canStart()).toBe(false);
    r.addPlayer(profile("bob"), 1);
    expect(r.canStart()).toBe(true);
    r.moveTo("COUNTDOWN", 2);
    expect(r.canStart()).toBe(false);
  });

  it("takes late joiners during the countdown until shortly before the start", () => {
    const r = room();
    r.addPlayer(profile("bob"), 1);
    r.moveTo("COUNTDOWN", 2);
    r.startsAt = 2 + 5000;
    // Joining during the countdown seats the player ready, with the others.
    expect(r.addPlayer(profile("eve"), 3).ready).toBe(true);
    expect(r.isOpen(2 + 5000 - r.lateJoinCutoffMs)).toBe(false);
    expect(() => r.addPlayer(profile("joe"), 2 + 5000 - r.lateJoinCutoffMs)).toThrow(
      /already started/,
    );
  });

  it("forgets the countdown when it falls back to the lobby", () => {
    const r = room();
    r.addPlayer(profile("bob"), 1);
    r.moveTo("COUNTDOWN", 2);
    r.startsAt = 5002;
    r.removePlayer("id-bob", 3);
    r.backToLobby(3);
    expect(r.snapshot(3)).toMatchObject({ state: "WAITING", startsAt: null, nextCode: null });
  });

  it("rejects invalid transitions", () => {
    expect(() => {
      room().moveTo("IN_PROGRESS", 1);
    }).toThrow(/WAITING to IN_PROGRESS/);
  });

  it("hands the host role to the longest-seated connected player", () => {
    const r = room();
    r.addPlayer(profile("bob"), 1).sockets.add("s1");
    r.addPlayer(profile("eve"), 2).sockets.add("s2");
    r.removePlayer("id-host", 3);
    expect(r.hostId).toBe("id-bob");
    expect(r.snapshot(3).players.map((player) => player.username)).toEqual(["bob", "eve"]);
  });

  it("keeps players who leave mid-race in the standings", () => {
    const r = room();
    r.addPlayer(profile("bob"), 1);
    r.setReady("id-host", true, 2);
    r.setReady("id-bob", true, 2);
    r.syncReadiness(2);
    r.moveTo("COUNTDOWN", 3);
    r.moveTo("IN_PROGRESS", 4);
    r.removePlayer("id-bob", 5);
    expect(r.snapshot(5).players.find((player) => player.username === "bob")?.outcome).toBe("LEFT");
    expect(r.active()).toHaveLength(1);
  });
});
