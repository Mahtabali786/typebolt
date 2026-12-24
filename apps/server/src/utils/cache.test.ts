import { describe, expect, it, vi } from "vitest";

import { TtlCache } from "./cache.js";

describe("TtlCache", () => {
  it("loads once until the entry expires", async () => {
    const cache = new TtlCache(1000);
    const load = vi.fn(() => Promise.resolve(1));
    await cache.get("a", load, 0);
    await cache.get("a", load, 500);
    expect(load).toHaveBeenCalledTimes(1);
    await cache.get("a", load, 1500);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("answers a stale value at once while a fresh one loads", async () => {
    const cache = new TtlCache(1000, 5000);
    let value = 1;
    const load = vi.fn(() => Promise.resolve(value));
    await cache.get("a", load, 0);
    value = 2;
    expect(await cache.get("a", load, 1500)).toBe(1);
    await vi.waitFor(async () => {
      expect(await cache.get("a", load, 1600)).toBe(2);
    });
    expect(load).toHaveBeenCalledTimes(2);
    // Too old to show: waits for a fresh value.
    value = 3;
    expect(await cache.get("a", load, 60_000)).toBe(3);
  });

  it("keeps the stale value when a refresh fails, and drops a refresh that was invalidated", async () => {
    const cache = new TtlCache(1000, 5000);
    await cache.get("a", () => Promise.resolve(1), 0);
    expect(await cache.get("a", () => Promise.reject(new Error("x")), 1500)).toBe(1);
    await new Promise((resolve) => setTimeout(resolve, 0));

    let finish: (value: number) => void = () => undefined;
    void cache.get("a", () => new Promise<number>((resolve) => (finish = resolve)), 1600);
    cache.invalidate("a");
    await cache.get("a", () => Promise.resolve(5), 1700);
    finish(4);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(await cache.get("a", () => Promise.resolve(6), 1800)).toBe(5);
  });

  it("forgets failed loads and invalidated keys", async () => {
    const cache = new TtlCache(1000);
    await expect(cache.get("a", () => Promise.reject(new Error("x")), 0)).rejects.toThrow();
    expect(await cache.get("a", () => Promise.resolve(2), 0)).toBe(2);
    cache.invalidate("a");
    expect(await cache.get("a", () => Promise.resolve(3), 0)).toBe(3);
  });
});
