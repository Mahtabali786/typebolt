import type { Ack, RaceErrorCode, RoomState } from "@typinglab/shared";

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
