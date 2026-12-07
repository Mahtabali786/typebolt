import { describe, expect, it } from "vitest";

import { compatible, formGroups, rangeFor, type QueueEntry } from "./race.queue.js";

const entry = (userId: string, skill: number | null, queuedAt = 0, language = "en"): QueueEntry =>
  ({ userId, skill, queuedAt, language }) as QueueEntry;

const ids = (groups: QueueEntry[][]) => groups.map((group) => group.map((e) => e.userId).sort());

describe("matchmaking rules", () => {
  it("widens the accepted skill range while waiting, then accepts anyone", () => {
    expect(rangeFor(entry("a", 50), 0)).toBe(10);
    expect(rangeFor(entry("a", 50), 10_000)).toBe(25);
    expect(rangeFor(entry("a", 50), 30_000)).toBeNull();
    expect(rangeFor(entry("a", null), 0)).toBeNull();
  });

  it("pairs similar players at once and distant players only after waiting", () => {
    const slow = entry("slow", 30);
    const fast = entry("fast", 80);
    const close = entry("close", 36);
    expect(ids(formGroups([slow, fast, close], 0))).toEqual([["close", "slow"]]);
    expect(compatible(slow, fast, 0)).toBe(false);
    expect(compatible(slow, fast, 30_000)).toBe(true);
    expect(ids(formGroups([slow, fast], 30_000))).toEqual([["fast", "slow"]]);
  });

  it("never groups players who have blocked each other", () => {
    const apart = (a: string, b: string) => [a, b].sort().join() === "a,b";
    const players = [entry("a", null), entry("b", null), entry("c", null)];
    const groups = formGroups(players, 0, 3, apart);
    expect(ids(groups)).toEqual([["a", "c"]]);
    expect(formGroups(players.slice(0, 2), 0, 3, apart)).toEqual([]);
  });

  it("matches players without history with anyone, but never across languages", () => {
    expect(ids(formGroups([entry("new", null), entry("pro", 120)], 0))).toEqual([["new", "pro"]]);
    expect(formGroups([entry("en", null), entry("ur", null, 0, "ur")], 0)).toEqual([]);
  });

  it("places each player in at most one group of at most the match size", () => {
    const players = Array.from({ length: 9 }, (_, index) => entry(`p${String(index)}`, 50, index));
    const groups = formGroups(players, 100, 4);
    expect(groups.map((group) => group.length)).toEqual([4, 4]);
    const all = groups.flat().map((e) => e.userId);
    expect(new Set(all).size).toBe(all.length);
    // The longest waiting are served first; the newest player waits for the next pass.
    expect(all).not.toContain("p8");
  });

  it("requires everyone in a group to accept everyone else", () => {
    // b and c are each within 10 of a, but 16 apart from each other.
    const groups = formGroups([entry("a", 50), entry("b", 42), entry("c", 58)], 0, 4);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toHaveLength(2);
  });
});
