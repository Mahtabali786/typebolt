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

  it("forgets failed loads and invalidated keys", async () => {
    const cache = new TtlCache(1000);
    await expect(cache.get("a", () => Promise.reject(new Error("x")), 0)).rejects.toThrow();
    expect(await cache.get("a", () => Promise.resolve(2), 0)).toBe(2);
    cache.invalidate("a");
    expect(await cache.get("a", () => Promise.resolve(3), 0)).toBe(3);
  });
});
