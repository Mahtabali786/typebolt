import type { RacePlayer, RoomState } from "@typinglab/shared";
import { describe, expect, it } from "vitest";

import {
  countdownSeconds,
  formatDelta,
  formatElapsed,
  lobbyStatus,
  ordinal,
  racerCursors,
  raceMoments,
  resultBadges,
  speedSeries,
  finishHeadline,
  racePhase,
  serverNow,
  unwrapAck,
} from "./race";

const room = (patch: Partial<RoomState>): RoomState => ({
  code: "ABCDEF",
  competitionId: "c",
  visibility: "PRIVATE",
  startMode: "auto",
  quickJoin: false,
  practice: false,
  source: null,
  tournament: null,
  state: "WAITING",
  maxPlayers: 5,
  settings: {
    language: "en",
    text: "words",
    wordCount: 30,
    timeLimitSeconds: 120,
    mode: "standard",
  },
  players: [],
  serverTime: 0,
  countdownStartedAt: null,
  startsAt: null,
  endsAt: null,
  reason: null,
  nextCode: null,
  preview: null,
  text: null,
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

  it("says what the lobby is waiting for", () => {
    const player = { outcome: null } as RoomState["players"][number];
    expect(lobbyStatus(room({ players: [player] }))).toBe("Waiting for a 2nd player");
    // A second player starts the countdown at once: the lobby is on its way out.
    expect(lobbyStatus(room({ players: [player, player] }))).toBe("Starting…");
    // A room its host starts waits for them; the host is told it's up to them.
    const host = {
      outcome: null,
      isHost: true,
      username: "ann",
      displayName: "Ann",
    } as RoomState["players"][number];
    const hosted = room({ startMode: "host", players: [host, player] });
    expect(lobbyStatus(hosted, "bob")).toBe("Waiting for Ann to start");
    expect(lobbyStatus(hosted, "ann")).toBe("Ready when you are");
  });

  it("shows every active opponent as a caret in the text, in their own colour", () => {
    const racer = (username: string, progress: number, extra: Partial<RacePlayer> = {}) =>
      ({
        username,
        displayName: username.toUpperCase(),
        progress,
        typed: progress,
        outcome: null,
        rejected: false,
        finished: false,
        ...extra,
      }) as RacePlayer;
    const players = [
      racer("me", 0.5),
      racer("near", 0.45),
      racer("far", 0.05),
      racer("ahead", 0.6),
      racer("mid", 0.3),
      racer("idle", 0),
      racer("gone", 0.5, { outcome: "LEFT" }),
      racer("cheat", 0.5, { rejected: true }),
      racer("done", 1, { finished: true }),
    ];
    const cursors = racerCursors(players, "me", 100);
    expect(cursors.map((cursor) => cursor.key)).toEqual(["near", "far", "ahead", "mid", "idle"]);
    expect(cursors[0]).toMatchObject({ key: "near", label: "NEAR", at: 45 });
    // Each racer keeps one colour, and different racers get different ones.
    expect(cursors[0]?.color).toBe(racerCursors(players, "me", 100)[0]?.color);
    expect(new Set(cursors.map((cursor) => cursor.color)).size).toBeGreaterThan(1);
    expect(racerCursors(players, "me", 0)).toEqual([]);
  });

  it("turns a trace of typed characters into speed per second", () => {
    // 5 characters a second is 60 wpm.
    expect(speedSeries([0, 5, 10, 15, 20])).toEqual([0, 60, 60, 60, 60]);
    expect(speedSeries([0, 10, 10, 10, 10])).toEqual([0, 120, 60, 40, 0]);
  });

  it("awards the fastest and most accurate runs, never on a tie", () => {
    const run = (username: string, wpm: number, accuracy: number, verified = true) =>
      ({
        username,
        result: { wpm, accuracy, verified, completed: true, durationMs: 1 },
      }) as RacePlayer;
    const badges = resultBadges([run("a", 80, 95), run("b", 70, 99), run("c", 90, 90, false)]);
    expect(badges.get("a")).toEqual(["fastest"]);
    expect(badges.get("b")).toEqual(["most accurate"]);
    expect(badges.has("c")).toBe(false);
    expect(resultBadges([run("a", 80, 95), run("b", 80, 95)]).size).toBe(0);
  });

  it("words the finish", () => {
    expect(finishHeadline(1, 3)).toBe("You won!");
    expect(finishHeadline(2, 3)).toBe("On the podium, 2nd place");
    expect(finishHeadline(4, 5)).toBe("You finished 4th");
    expect(finishHeadline(null, 3)).toBe("Not placed");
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

describe("race moments", () => {
  const racer = (
    username: string,
    place: number | null,
    wpm: number,
    durationMs: number,
    history: RacePlayer["history"] = null,
  ) =>
    ({
      username,
      displayName: username.toUpperCase(),
      place,
      outcome: place === null ? "DNF" : "FINISHED",
      result: { wpm, accuracy: 97, completed: place !== null, verified: true, durationMs },
      history,
    }) as RacePlayer;

  it("celebrates a new best, a clean sweep and a win streak", () => {
    const players = [
      racer("me", 1, 72, 20_000, { previousBest: 65, winStreak: 3 }),
      racer("bo", 2, 60, 24_000),
      racer("cy", 3, 50, 29_000),
    ];
    expect(raceMoments(players, "me", "English").map((moment) => moment.text)).toEqual([
      "New race best: 72 wpm (was 65)",
      "You beat all 2 racers",
      "3 wins in a row",
    ]);
  });

  it("spots a photo finish and a near miss on the best", () => {
    const players = [
      racer("bo", 1, 63, 21_800),
      racer("me", 2, 62, 22_100, { previousBest: 64, winStreak: 0 }),
      racer("cy", null, 0, 0),
    ];
    expect(raceMoments(players, "me", "English").map((moment) => moment.key)).toEqual([
      "near-best",
      "beat",
      "photo",
    ]);
    expect(raceMoments(players, "me", "English")[2]?.text).toBe(
      "Photo finish with BO: 0.3 s apart",
    );
  });

  it("announces a move into another division in a ranked race", () => {
    const up = { ...racer("me", 1, 70, 20_000), rating: { after: 1605, delta: 12 } };
    const down = { ...racer("me", 2, 50, 30_000), rating: { after: 1395, delta: -10 } };
    expect(raceMoments([up, racer("bo", 2, 60, 25_000)], "me", "English")[0]).toEqual({
      key: "promoted",
      icon: "⬆️",
      text: "Promoted to Platinum",
    });
    expect(raceMoments([racer("bo", 1, 60, 25_000), down], "me", "English")[0]?.key).toBe(
      "demoted",
    );
  });

  it("marks a first race, and says nothing before a result", () => {
    const first = [racer("me", 1, 40, 30_000, { previousBest: null, winStreak: 0 })];
    expect(raceMoments(first, "me", "German")).toEqual([
      { key: "first", icon: "🏁", text: "First German race on record" },
    ]);
    expect(raceMoments([{ ...first[0], result: null } as RacePlayer], "me", "German")).toEqual([]);
  });
});
