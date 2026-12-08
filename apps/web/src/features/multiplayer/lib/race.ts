import type { Ack, RaceErrorCode, RacePlayer, RoomState } from "@typinglab/shared";

/** Pure race helpers for the client: no React, no sockets. */

export class RaceRequestError extends Error {
  constructor(
    readonly code: RaceErrorCode | "TIMEOUT",
    message: string,
  ) {
    super(message);
    this.name = "RaceRequestError";
  }
}

/** The data of a successful acknowledgement, or a `RaceRequestError`. */
export function unwrapAck<T>(ack: Ack<T>): T {
  if (!ack.ok) throw new RaceRequestError(ack.error.code, ack.error.message);
  return ack.data;
}

export function raceErrorMessage(error: unknown): string {
  if (error instanceof RaceRequestError) {
    if (error.code === "TIMEOUT") return "The server didn't answer. Check your connection.";
    return error.message;
  }
  return "Something went wrong. Please try again.";
}

/** Local time expressed on the server's clock (`offsetMs` = server − client). */
export function serverNow(offsetMs: number | undefined, localNow: number = Date.now()): number {
  return localNow + (offsetMs ?? 0);
}

export type RacePhase =
  | { kind: "lobby" }
  | { kind: "countdown"; remainingMs: number }
  | { kind: "racing"; remainingMs: number }
  | { kind: "finished" }
  | { kind: "cancelled"; reason: string | null };

/**
 * Where the race is, from the server's state and timestamps. Clients never decide when a
 * race starts: they only count down to the server's `startsAt`.
 */
export function racePhase(room: RoomState, now: number): RacePhase {
  switch (room.state) {
    case "WAITING":
    case "READY":
      return { kind: "lobby" };
    case "COUNTDOWN":
    case "IN_PROGRESS": {
      const startsAt = room.startsAt ?? now;
      if (now < startsAt) return { kind: "countdown", remainingMs: startsAt - now };
      return { kind: "racing", remainingMs: Math.max(0, (room.endsAt ?? now) - now) };
    }
    case "FINISHED":
      return { kind: "finished" };
    case "CANCELLED":
      return { kind: "cancelled", reason: room.reason };
  }
}

/** Whole seconds left, rounded up: 5, 4, 3, 2, 1. */
export function countdownSeconds(remainingMs: number): number {
  return Math.max(0, Math.ceil(remainingMs / 1000));
}

export const formatRaceClock = (ms: number): string => {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(seconds / 60))}:${String(seconds % 60).padStart(2, "0")}`;
};

/**
 * What the lobby is waiting for: a second player, the public room's start timer, readiness
 * or the host. Public rooms start by themselves; the host starts a private room.
 */
export function lobbyStatus(
  room: Pick<RoomState, "visibility" | "players" | "autoStartAt" | "state">,
  now: number,
  isHost: boolean,
): string {
  const seated = room.players.filter((player) => player.outcome !== "LEFT").length;
  if (seated < 2) return "Waiting for a 2nd player";
  if (room.visibility === "PUBLIC") {
    if (room.autoStartAt !== null) {
      return `Starting in ${String(countdownSeconds(room.autoStartAt - now))} s`;
    }
    return "Starting…";
  }
  if (isHost)
    return room.state === "READY" ? "Everyone is ready. Start the race" : "You can start the race";
  return room.state === "READY"
    ? "Everyone is ready. Waiting for the host"
    : "Waiting for the host to start";
}

/** How many opponents show as cursors in the text: the ones closest to the player. */
export const RACER_CURSORS = 3;

/**
 * The closest opponents as cursors in the race text: their typed characters (from the
 * server's live progress) mapped onto the text. Players who left, were rejected or haven't
 * typed yet don't show.
 */
export function racerCursors(
  players: readonly RacePlayer[],
  me: string | undefined,
  textLength: number,
): { key: string; label: string; at: number }[] {
  if (textLength <= 0) return [];
  const mine = players.find((player) => player.username === me)?.progress ?? 0;
  return players
    .filter(
      (player) =>
        player.username !== me &&
        player.outcome !== "LEFT" &&
        !player.rejected &&
        player.progress > 0 &&
        !player.finished,
    )
    .sort((a, b) => Math.abs(a.progress - mine) - Math.abs(b.progress - mine))
    .slice(0, RACER_CURSORS)
    .map((player) => ({
      key: player.username,
      label: player.displayName,
      at: Math.min(textLength - 1, Math.round(player.progress * textLength)),
    }));
}

export const invitePath = (code: string): string => `/race/${code}`;

/** "1st", "2nd", "3rd", "4th"… */
export function ordinal(place: number): string {
  const tens = place % 100;
  if (tens >= 11 && tens <= 13) return `${String(place)}th`;
  return `${String(place)}${["th", "st", "nd", "rd"][place % 10] ?? "th"}`;
}

/** Elapsed race time, m:ss, counted from the server's start time. */
export const formatElapsed = (ms: number): string => {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(seconds / 60))}:${String(seconds % 60).padStart(2, "0")}`;
};

export const OUTCOME_LABELS = {
  FINISHED: "Finished",
  DNF: "Did not finish",
  LEFT: "Left",
} as const;

/** A rating change with its sign: "+12.4", "-3.0". */
export function formatDelta(delta: number): string {
  return `${delta > 0 ? "+" : ""}${delta.toFixed(1)}`;
}

/**
 * Speed at each second of a race, from the server's trace of typed characters per second:
 * words per minute over the last few seconds (a short window smooths single keystrokes).
 */
export function speedSeries(trace: readonly number[], windowSeconds = 3): number[] {
  return trace.map((chars, second) => {
    if (second === 0) return 0;
    const span = Math.min(windowSeconds, second);
    const before = trace[second - span] ?? 0;
    return Math.max(0, Math.round(((chars - before) / 5) * (60 / span)));
  });
}

export type ResultBadge = "fastest" | "most accurate";

/**
 * Badges for the results table: the fastest and the most accurate verified run. A badge
 * goes to a single player only; ties award nobody.
 */
export function resultBadges(players: readonly RacePlayer[]): Map<string, ResultBadge[]> {
  const verified = players.filter((player) => player.result?.verified === true);
  const badges = new Map<string, ResultBadge[]>();
  const award = (badge: ResultBadge, value: (player: RacePlayer) => number) => {
    if (verified.length < 2) return;
    const best = Math.max(...verified.map(value));
    const winners = verified.filter((player) => value(player) === best);
    const [winner] = winners;
    if (winners.length !== 1 || !winner) return;
    badges.set(winner.username, [...(badges.get(winner.username) ?? []), badge]);
  };
  award("fastest", (player) => player.result?.wpm ?? 0);
  award("most accurate", (player) => player.result?.accuracy ?? 0);
  return badges;
}

/** The headline for a player's finish: "You won!", "You finished 2nd", … */
export function finishHeadline(place: number | null, racers: number): string {
  if (place === 1) return racers > 1 ? "You won!" : "You finished";
  if (place !== null) return `You finished ${ordinal(place)}`;
  return "Not placed";
}
