import type { RoomState } from "@typinglab/shared";
import { describe, expect, it } from "vitest";

import {
  countdownSeconds,
  formatDelta,
  formatElapsed,
  ordinal,
  racePhase,
  serverNow,
  unwrapAck,
} from "./race";

const room = (patch: Partial<RoomState>): RoomState => ({
  code: "ABCDEF",
  competitionId: "c",
  visibility: "PRIVATE",
  state: "WAITING",
  maxPlayers: 5,
  settings: { language: "en", text: "words", wordCount: 30, timeLimitSeconds: 120 },
  players: [],
  serverTime: 0,
  countdownStartedAt: null,
  startsAt: null,
  endsAt: null,
  reason: null,
  ...patch,
});

describe("race helpers", () => {
  it("counts down to the server's start time, then races until the end", () => {
    const racing = room({ state: "COUNTDOWN", startsAt: 10_000, endsAt: 70_000 });
    expect(racePhase(racing, 7_500)).toEqual({ kind: "countdown", remainingMs: 2_500 });
    expect(countdownSeconds(2_500)).toBe(3);
    // The client's clock passed startsAt before the IN_PROGRESS state arrived: still racing.
    expect(racePhase(racing, 10_000)).toEqual({ kind: "racing", remainingMs: 60_000 });
    expect(racePhase(room({ state: "READY" }), 0)).toEqual({ kind: "lobby" });
    expect(racePhase(room({ state: "CANCELLED", reason: "Everyone left" }), 0)).toEqual({
      kind: "cancelled",
      reason: "Everyone left",
    });
  });

  it("applies the clock offset", () => {
    expect(serverNow(250, 1_000)).toBe(1_250);
    expect(serverNow(undefined, 1_000)).toBe(1_000);
  });

  it("formats places and elapsed time", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 101].map(ordinal)).toEqual([
      "1st",
      "2nd",
      "3rd",
      "4th",
      "11th",
      "12th",
      "13th",
      "21st",
      "22nd",
      "101st",
    ]);
    expect(formatElapsed(65_900)).toBe("1:05");
  });

  it("unwraps acknowledgements", () => {
    expect(unwrapAck({ ok: true, data: 1 })).toBe(1);
    expect(() =>
      unwrapAck({ ok: false, error: { code: "ROOM_FULL", message: "This room is full" } }),
    ).toThrow("This room is full");
  });

  it("signs rating changes", () => {
    expect([12.44, -3, 0].map(formatDelta)).toEqual(["+12.4", "-3.0", "0.0"]);
  });
});
