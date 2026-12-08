/**
 * The race room lifecycle as an explicit state machine. The server owns every
 * transition; anything not listed here is rejected.
 *
 *   WAITING ──► READY ──► COUNTDOWN ──► IN_PROGRESS ──► FINISHED
 *      │ ▲        │           ▲ │
 *      │ └────────┴───────────┼─┘ (a player un-readies, leaves or joins)
 *      └──────────────────────┘ (the host starts, or a public room's timer runs out,
 *                                 with at least two players, ready or not)
 *   any non-final state ──► CANCELLED
 */
export const RACE_STATES = [
  "WAITING",
  "READY",
  "COUNTDOWN",
  "IN_PROGRESS",
  "FINISHED",
  "CANCELLED",
] as const;
export type RaceState = (typeof RACE_STATES)[number];

const TRANSITIONS: Record<RaceState, readonly RaceState[]> = {
  WAITING: ["READY", "COUNTDOWN", "CANCELLED"],
  READY: ["WAITING", "COUNTDOWN", "CANCELLED"],
  // Players dropping below the minimum during the countdown send the room back to waiting.
  COUNTDOWN: ["IN_PROGRESS", "WAITING", "CANCELLED"],
  IN_PROGRESS: ["FINISHED", "CANCELLED"],
  FINISHED: [],
  CANCELLED: [],
};

export function canTransition(from: RaceState, to: RaceState): boolean {
  return TRANSITIONS[from].includes(to);
}

export class InvalidTransitionError extends Error {
  constructor(
    readonly from: RaceState,
    readonly to: RaceState,
  ) {
    super(`Invalid race transition ${from} → ${to}`);
    this.name = "InvalidTransitionError";
  }
}

/** Returns `to`, or throws when the transition is not allowed. */
export function transition(from: RaceState, to: RaceState): RaceState {
  if (!canTransition(from, to)) throw new InvalidTransitionError(from, to);
  return to;
}

export const isFinalState = (state: RaceState) => state === "FINISHED" || state === "CANCELLED";
/** Players may join, leave freely and change readiness only before the countdown. */
export const isLobbyState = (state: RaceState) => state === "WAITING" || state === "READY";
