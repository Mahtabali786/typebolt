import { describe, expect, it } from "vitest";

import {
  botProfile,
  BOT_RANGE,
  botSpeeds,
  botTimeline,
  ghostTimeline,
  isVirtualId,
  PaceTracker,
  virtualRandom,
} from "./race.virtual.js";

describe("bot timelines", () => {
  it("types the whole text at the speed asked for, after a short reaction", () => {
    const times = botTimeline(300, 60, 96, virtualRandom(7));
    expect(times).toHaveLength(300);
    // Never out of order.
    expect(times.every((at, index) => index === 0 || at >= (times[index - 1] ?? 0))).toBe(true);
    const first = times[0] ?? 0;
    expect(first).toBeGreaterThanOrEqual(250);
    expect(first).toBeLessThan(1000);
    // 300 characters at 60 wpm is 60 s, plus the reaction.
    const last = times.at(-1) ?? 0;
    expect(last).toBeGreaterThan(60_000);
    expect(last).toBeLessThan(60_800);
  });

  it("is the same for the same seed, and different for another", () => {
    expect(botTimeline(50, 70, 97, virtualRandom(1))).toEqual(
      botTimeline(50, 70, 97, virtualRandom(1)),
    );
    expect(botTimeline(50, 70, 97, virtualRandom(1))).not.toEqual(
      botTimeline(50, 70, 97, virtualRandom(2)),
    );
  });

  it("spreads bot speeds around the player's own, within sane bounds", () => {
    const speeds = botSpeeds(60, 3, virtualRandom(3));
    expect(speeds).toHaveLength(3);
    expect(Math.min(...speeds)).toBeLessThan(60);
    expect(Math.max(...speeds)).toBeGreaterThan(60);
    expect(botSpeeds(5, 3, virtualRandom(3)).every((wpm) => wpm >= 15)).toBe(true);
    expect(botSpeeds(400, 3, virtualRandom(3)).every((wpm) => wpm <= 180)).toBe(true);
  });

  it("gives bots distinct names and ids that can never be a user's", () => {
    const random = virtualRandom(9);
    const taken = new Set<string>();
    const bots = [0, 1, 2].map((index) => {
      const bot = botProfile(index, 50, random, taken);
      taken.add(bot.profile.username);
      return bot;
    });
    expect(new Set(bots.map((bot) => bot.profile.username)).size).toBe(3);
    for (const bot of bots) {
      expect(isVirtualId(bot.profile.userId)).toBe(true);
      expect(bot.racer).toMatchObject({ kind: "bot", label: "50 wpm" });
    }
    expect(isVirtualId("0190a1b2-0000-7000-8000-000000000000")).toBe(false);
  });
});

describe("ghost timelines", () => {
  it("replays a run: each character at the moment the run reached it", () => {
    // 10 characters in the first second, 20 more in the next.
    const times = ghostTimeline(
      [
        [1000, 10],
        [2000, 30],
      ],
      30,
    );
    expect(times[9]).toBe(1000);
    expect(times[19]).toBe(1500);
    expect(times[29]).toBe(2000);
  });

  it("carries on at the run's average speed on a longer text", () => {
    const times = ghostTimeline([[2000, 20]], 30);
    // 100 ms a character on average: 10 more characters take another second.
    expect(times[29]).toBe(3000);
  });
});

describe("pace trackers", () => {
  const times = [100, 200, 300, 400, 500];

  it("follows the clock, and knows its result from the start", () => {
    let now = 10_000;
    const pace = new PaceTracker(times, 10_000, 20_000, 97, () => now);
    expect(pace.typedChars()).toBe(0);
    expect(pace.stats()).toMatchObject({ progress: 0, finished: false, wpm: 0 });
    now = 10_250;
    expect(pace.typedChars()).toBe(2);
    expect(pace.stats().progress).toBeCloseTo(0.4);
    now = 11_000;
    expect(pace.stats()).toMatchObject({ progress: 1, finished: true, finishedAt: 10_500 });
    expect(pace.finishAt).toBe(10_500);
    // 5 characters in 0.5 s: 120 wpm.
    expect(pace.result).toMatchObject({ completed: true, verified: true, wpm: 120, accuracy: 97 });
  });

  it("doesn't finish when the time runs out first", () => {
    const pace = new PaceTracker(times, 0, 250, 95, () => 1000);
    expect(pace.finishAt).toBeNull();
    expect(pace.result).toMatchObject({ completed: false, correctChars: 2, durationMs: 250 });
    expect(pace.stats().finished).toBe(false);
  });
});

describe("BOT_RANGE", () => {
  it("fills a Quick Join room with 2 to 5 bots, however many people are online", () => {
    expect(BOT_RANGE).toEqual([2, 5]);
  });
});
