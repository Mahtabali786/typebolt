import {
  buildTest,
  graphemes,
  DEFAULT_TEST_SETUP,
  testSetupSchema,
  TypingEngine,
  type EngineEvent,
} from "@typinglab/shared";
import { describe, expect, it } from "vitest";

import { LiveTracker } from "./race.live.js";

const setup = testSetupSchema.parse({
  ...DEFAULT_TEST_SETUP,
  mode: "custom",
  customText: "alpha beta gamma delta",
  timeLimitSeconds: 60,
});
const built = buildTest(setup, 1);
const config = built.engine;
const text = config.text;

/** A plausible run: one key every ~150 ms from t = 10 000 (client clock). */
function typed(input = text): EngineEvent[] {
  const engine = new TypingEngine(config);
  let at = 10_000;
  for (const [index, char] of graphemes(input).entries()) {
    engine.insert(char, at);
    at += 140 + (index % 4) * 10;
  }
  return [...engine.events];
}

const START = 1_000_000;
const tracker = () => new LiveTracker(config, text.length, START);

describe("LiveTracker", () => {
  it("replays valid batches and reports server-computed stats", () => {
    const live = tracker();
    const events = typed();
    const now = START + 10_000;
    expect(live.accept(0, events.slice(0, 10), now)).toEqual({ ok: true, received: 10 });
    expect(live.accept(10, events.slice(10), now)).toEqual({ ok: true, received: events.length });
    const stats = live.stats();
    expect(stats).toMatchObject({ progress: 1, finished: true, finishedAt: now, rejected: false });
    expect(stats.wpm).toBeGreaterThan(50);
    expect(live.continuedBy(events)).toBe(true);
  });

  it("moves a racer forward only on what they type right; wrong words to the end aren't a finish", () => {
    const live = tracker();
    // Same length as the text, every word wrong: the caret reaches the end, the racer doesn't.
    const junk = typed("zzzzz zzzz zzzzz zzzzz");
    const now = START + 10_000;
    expect(live.accept(0, junk, now).ok).toBe(true);
    const stats = live.stats();
    expect(stats.finished).toBe(true); // typed to the end
    expect(stats.typed).toBe(1);
    expect(stats.progress).toBeLessThan(0.2);
    expect(stats.finishedAt).toBeNull(); // not placed as a finisher
  });

  it("still counts a finish with a single wrong letter", () => {
    const live = tracker();
    const now = START + 10_000;
    expect(live.accept(0, typed("alpha beta gamma deltx"), now).ok).toBe(true);
    expect(live.stats()).toMatchObject({ finished: true, finishedAt: now });
  });

  it("asks for a resend after a gap and accepts identical repeats", () => {
    const live = tracker();
    const events = typed();
    const now = START + 10_000;
    live.accept(0, events.slice(0, 5), now);
    expect(live.accept(8, events.slice(8, 12), now)).toEqual({ ok: true, received: 5 });
    expect(live.accept(0, events.slice(0, 9), now)).toEqual({ ok: true, received: 9 });
  });

  it.each([
    [
      "a resend that differs",
      (events: EngineEvent[]) => [{ ...events[0], at: 1 } as EngineEvent],
      0,
      /conflicts/,
    ],
    [
      "times going backwards",
      (events: EngineEvent[]) => [events[1], events[0]] as EngineEvent[],
      0,
      /backwards/,
    ],
    ["appended text", () => [{ type: "append", text: " more" }] as EngineEvent[], 0, /Unexpected/],
    [
      "a pasted block",
      () => [{ type: "insert", text: "x".repeat(41), at: 10_000 }] as EngineEvent[],
      0,
      /Pasted/,
    ],
    [
      "a delete with nothing to delete",
      () => [{ type: "deleteBackward", at: 10_000 }] as EngineEvent[],
      0,
      /Malformed/,
    ],
  ])("rejects %s, for the rest of the race", (_name, make, from, reason) => {
    const live = tracker();
    const events = typed();
    if (_name === "a resend that differs") live.accept(0, events.slice(0, 2), START + 10_000);
    const outcome = live.accept(from, make(events), START + 10_000);
    expect(outcome).toMatchObject({ ok: false, reason: expect.stringMatching(reason) as unknown });
    expect(live.accept(live.count, [], START + 20_000).ok).toBe(false);
    expect(live.stats().rejected).toBe(true);
  });

  it("rejects typing before the start, faster than humanly possible, or ahead of the clock", () => {
    const events = typed();
    expect(tracker().accept(0, events.slice(0, 3), START - 5_000)).toMatchObject({ ok: false });
    // 22 characters in 0.3 s of race: far beyond 25 characters a second.
    expect(tracker().accept(0, events, START + 300)).toMatchObject({
      ok: false,
      reason: expect.stringMatching(/faster|more time/) as unknown,
    });
    // The keystrokes span ~3 s, but only 1 s has passed on the server.
    const slow = tracker();
    expect(slow.accept(0, events.slice(0, 20), START + 1_000)).toMatchObject({ ok: false });
  });

  it("detects a submission that doesn't continue the live stream", () => {
    const live = tracker();
    const events = typed();
    live.accept(0, events.slice(0, 6), START + 10_000);
    expect(live.continuedBy(events)).toBe(true);
    expect(live.continuedBy(typed("alphx beta gamma delta"))).toBe(false);
    expect(live.continuedBy(events.slice(0, 3))).toBe(false);
  });
});
