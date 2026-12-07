import type { EngineEvent } from "@typinglab/shared";
import { describe, expect, it } from "vitest";

import { assessIntegrity, INTEGRITY_FLAGS } from "./tests.integrity.js";

const keys = (count: number, interval: (index: number) => number): EngineEvent[] => {
  let at = 0;
  return Array.from({ length: count }, (_, index) => {
    at += interval(index);
    return { type: "insert", text: "a", at };
  });
};

const human = keys(120, (index) => 90 + ((index * 37) % 60)); // 90–150 ms, uneven
const base = { result: { wpm: 80, durationMs: 15_000 }, clientFlags: [], wallClockMs: 16_000 };

describe("assessIntegrity", () => {
  it("passes ordinary human typing", () => {
    expect(assessIntegrity({ ...base, events: human })).toEqual([]);
  });

  it("flags client-reported paste, autocorrect and synthetic events", () => {
    expect(
      assessIntegrity({ ...base, events: human, clientFlags: ["paste", "untrusted"] }).sort(),
    ).toEqual([INTEGRITY_FLAGS.PASTE, INTEGRITY_FLAGS.UNTRUSTED].sort());
  });

  it("flags a test that claims to have lasted longer than it existed", () => {
    expect(assessIntegrity({ ...base, events: human, wallClockMs: 5000 })).toContain(
      INTEGRITY_FLAGS.TIMING,
    );
    // within tolerance is fine
    expect(assessIntegrity({ ...base, events: human, wallClockMs: 14_000 })).not.toContain(
      INTEGRITY_FLAGS.TIMING,
    );
  });

  it("flags machine-even keystroke intervals (a macro)", () => {
    expect(assessIntegrity({ ...base, events: keys(80, () => 50) })).toContain(
      INTEGRITY_FLAGS.UNIFORM,
    );
  });

  it("flags bulk inserts and impossible speeds", () => {
    const bulk: EngineEvent[] = [{ type: "insert", text: "x".repeat(60), at: 0 }];
    expect(assessIntegrity({ ...base, events: bulk })).toContain(INTEGRITY_FLAGS.BULK);
    expect(
      assessIntegrity({ ...base, events: human, result: { wpm: 400, durationMs: 15_000 } }),
    ).toContain(INTEGRITY_FLAGS.SPEED);
  });

  it("allows a normal IME commit of a few characters", () => {
    const ime: EngineEvent[] = [...human, { type: "insert", text: "你好世界", at: 99_999 }];
    expect(assessIntegrity({ ...base, events: ime })).toEqual([]);
  });
});
