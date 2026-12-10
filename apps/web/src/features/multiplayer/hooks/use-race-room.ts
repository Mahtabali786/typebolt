"use client";

import {
  isFinalState,
  isLobbyState,
  type RaceAssignment,
  type RaceStandingsEvent,
  type RoomState,
} from "@typinglab/shared";
import { useCallback, useEffect, useMemo, useState } from "react";

import type { AppSocket } from "@/lib/socket";

import { raceErrorMessage } from "../lib/race";
import { raceActions, type RaceActions } from "../lib/race-actions";
import type { RaceConnectionStatus } from "./use-race-connection";

export interface RaceRoomState {
  room: RoomState | null;
  /** This player's issued test, once the countdown has started. */
  assignment: RaceAssignment | null;
  /** The room couldn't be joined (gone, full or already racing). */
  joinError: string | null;
  /** The server took this player out of the race for typing nothing (result not saved). */
  removed: boolean;
  /** The last request that failed (shown briefly next to the controls). */
  actionError: string | null;
  pending: keyof RaceActions | null;
  /** Runs one request, tracking it as `pending` and reporting a failure as `actionError`. */
  run: <T>(
    name: keyof RaceActions,
    send: (actions: RaceActions) => Promise<T>,
  ) => Promise<T | undefined>;
}

/**
 * Joins room `code` and mirrors it from the server: every `room:state` replaces the local
 * copy, `race:progress` updates one player's bar, and `race:assignment` delivers the test.
 * After a reconnect the server resends the room, and the join is repeated (it is
 * idempotent for a seated player).
 */
export function useRaceRoom(
  socket: AppSocket,
  status: RaceConnectionStatus,
  code: string,
): RaceRoomState {
  const [room, setRoom] = useState<RoomState | null>(null);
  const [assignment, setAssignment] = useState<RaceAssignment | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pending, setPending] = useState<keyof RaceActions | null>(null);
  const [removed, setRemoved] = useState(false);
  const actions = useMemo(() => raceActions(socket), [socket]);
  const final = room !== null && isFinalState(room.state);

  useEffect(() => {
    const onState = (next: RoomState) => {
      if (next.code === code) setRoom(next);
    };
    const onAssignment = (next: RaceAssignment) => {
      if (next.code === code) setAssignment(next);
    };
    // Live standings (2 Hz) update the players in place; room states replace everything.
    const onStandings = (event: RaceStandingsEvent) => {
      if (event.code !== code) return;
      const live = new Map(event.players.map((player) => [player.username, player]));
      setRoom(
        (current) =>
          current && {
            ...current,
            players: current.players.map((player) => ({
              ...player,
              ...live.get(player.username),
            })),
          },
      );
    };
    const onRemoved = (event: { code: string }) => {
      if (event.code === code) setRemoved(true);
    };
    socket.on("room:state", onState);
    socket.on("race:assignment", onAssignment);
    socket.on("race:standings", onStandings);
    socket.on("room:removed", onRemoved);
    return () => {
      socket.off("room:removed", onRemoved);
      socket.off("room:state", onState);
      socket.off("race:assignment", onAssignment);
      socket.off("race:standings", onStandings);
    };
  }, [socket, code]);

  useEffect(() => {
    // Taken out of the race: never rejoin it (not even after a reconnect).
    if (status !== "online" || final || removed) return;
    let cancelled = false;
    actions.join(code).then(
      (joined) => {
        if (cancelled) return;
        setRoom(joined);
        setJoinError(null);
      },
      (error: unknown) => {
        if (!cancelled) setJoinError(raceErrorMessage(error));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [actions, code, status, final, removed]);

  useEffect(() => {
    if (!actionError) return;
    const timer = setTimeout(() => {
      setActionError(null);
    }, 4000);
    return () => {
      clearTimeout(timer);
    };
  }, [actionError]);

  const run = useCallback(
    async <T>(name: keyof RaceActions, send: (actions: RaceActions) => Promise<T>) => {
      setPending(name);
      setActionError(null);
      try {
        return await send(actions);
      } catch (error) {
        setActionError(raceErrorMessage(error));
        return undefined;
      } finally {
        setPending(null);
      }
    },
    [actions],
  );

  // A fallback to the lobby (someone left during the countdown) voids the assignment.
  const current = room && !isLobbyState(room.state) ? assignment : null;
  return { room, assignment: current, joinError, removed, actionError, pending, run };
}
