import { buildTest } from "@typinglab/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { guestDrill, guestLevel, recordGuestVerdict } from "./guest-practice";

describe("guest practice", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("builds a playable drill packed with the chosen keys", () => {
    const drill = guestDrill({ mode: "weak-keys", keys: ["j", "k"] });
    expect(drill.drill).toMatchObject({ mode: "weak-keys", level: 1, focusKeys: ["j", "k"] });
    expect(drill.setup.mode).toBe("custom");
    expect(buildTest(drill.setup, drill.seed).engine.text).toBe(drill.setup.customText);
  });

  it("levels up after two passes in a row, on this device", () => {
    expect(guestLevel("speed")).toBe(1);
    recordGuestVerdict("speed", 1, true);
    expect(guestLevel("speed")).toBe(1);
    recordGuestVerdict("speed", 1, true);
    expect(guestLevel("speed")).toBe(2);
    expect(guestDrill({ mode: "speed" }).drill.level).toBe(2);
  });

  it("still works with storage unavailable", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    });
    recordGuestVerdict("speed", 1, true);
    expect(guestLevel("speed")).toBe(1);
  });
});
