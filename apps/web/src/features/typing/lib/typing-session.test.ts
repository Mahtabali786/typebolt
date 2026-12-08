import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TypingSession } from "./typing-session";

let clock = 0;
const now = () => clock;

beforeEach(() => {
  vi.useFakeTimers();
  clock = 0;
});
afterEach(() => {
  vi.useRealTimers();
});

describe("TypingSession", () => {
  it("publishes a new snapshot on every action", () => {
    const session = new TypingSession({ text: "ab", mode: "words" }, { now });
    const listener = vi.fn();
    session.subscribe(listener);
    session.handle({ type: "insert", text: "a", at: 0 });
    expect(listener).toHaveBeenCalledOnce();
    expect(session.getSnapshot().cursor).toEqual({ word: 0, char: 1 });
  });

  it("counts a streak of correct keys, reset by a mistake and settled before listeners run", () => {
    const session = new TypingSession({ text: "abc abc", mode: "words" }, { now });
    const seen: number[] = [];
    session.subscribe(() => seen.push(session.streak));
    const type = (text: string) => session.handle({ type: "insert", text, at: clock++ });
    type("a");
    type("b");
    expect(type("x").mistake).toBe(true);
    session.handle({ type: "deleteBackward", at: clock++ }); // a correction keeps the count at 0
    type("c");
    type(" ");
    expect(seen).toEqual([1, 2, 0, 0, 1, 2]);
  });

  it("ticks while running and finishes a timed test on its own", () => {
    const session = new TypingSession(
      { text: "a b c d", mode: "time", durationMs: 1000 },
      { now, tickMs: 100 },
    );
    session.handle({ type: "insert", text: "a", at: 0 });
    clock = 600;
    vi.advanceTimersByTime(600);
    expect(session.getSnapshot().remainingMs).toBe(400);
    clock = 1100;
    vi.advanceTimersByTime(500);
    expect(session.getSnapshot().status).toBe("finished");
    expect(session.result?.durationMs).toBe(1000);
    expect(vi.getTimerCount()).toBe(0); // the timer stops with the test
  });

  it("keeps a timed test supplied with words", () => {
    const moreText = vi.fn(() => "x y z w v u t s r q p o n m l k j i h g");
    const session = new TypingSession(
      { text: "a", mode: "time", durationMs: 60_000 },
      { now, moreText },
    );
    expect(session.getSnapshot().words.length).toBeGreaterThanOrEqual(40);
    expect(moreText).toHaveBeenCalled();
  });

  it("reports whether an action was a mistake (for the error sound)", () => {
    const session = new TypingSession({ text: "ab", mode: "words" }, { now });
    expect(session.handle({ type: "insert", text: "a", at: 0 })).toEqual({
      accepted: true,
      mistake: false,
    });
    expect(session.handle({ type: "insert", text: "x", at: 10 })).toEqual({
      accepted: true,
      mistake: true,
    });
  });

  it("records anti-cheat flags without applying anything", () => {
    const session = new TypingSession({ text: "ab", mode: "words" }, { now });
    session.flag("paste");
    expect([...session.flags]).toEqual(["paste"]);
    expect(session.getSnapshot().status).toBe("idle");
  });

  it("stops its timer when disposed", () => {
    const session = new TypingSession({ text: "a b c", mode: "time", durationMs: 5000 }, { now });
    session.handle({ type: "insert", text: "a", at: 0 });
    expect(vi.getTimerCount()).toBe(1);
    session.dispose();
    expect(vi.getTimerCount()).toBe(0);
  });
});
