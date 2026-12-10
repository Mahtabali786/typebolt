"use client";

import { RACE_LIMITS } from "@typinglab/shared";
import { useEffect, useRef, useState } from "react";

import type { TypingSession } from "@/features/typing/lib/typing-session";
import type { AppSocket } from "@/lib/socket";

import { RaceRequestError } from "../lib/race";
import { raceActions } from "../lib/race-actions";

/**
 * Streams this player's new keystrokes to the server every 250 ms while racing. The server
 * replays them against the race text and computes everyone's live progress, speed and
 * position from them. A batch carries only the events after the last acknowledged one; a
 * lost acknowledgement or a reconnect simply resends from where the server says it is.
 * Returns the server's reason when it rejected the progress, and when (local clock) the
 * server last accepted new keystrokes: its inactivity timer runs from then.
 */
export function useLiveProgress(
  socket: AppSocket,
  session: TypingSession | null,
  active: boolean,
): { rejected: string | null; lastAcceptedAt: number | null } {
  const [rejected, setRejected] = useState<string | null>(null);
  // Tied to its session, so a new race (a new session) starts with no activity yet.
  const [accepted, setAccepted] = useState<{ session: TypingSession; at: number } | null>(null);
  const acked = useRef(0);
  const inFlight = useRef(false);

  useEffect(() => {
    acked.current = 0;
  }, [session]);

  useEffect(() => {
    if (!active || !session || rejected) return;
    const actions = raceActions(socket);
    const timer = window.setInterval(() => {
      const events = session.engine.events;
      if (inFlight.current || events.length <= acked.current || !socket.connected) return;
      inFlight.current = true;
      const from = acked.current;
      actions
        .progress(from, events.slice(from, from + RACE_LIMITS.maxProgressEvents))
        .then(({ received }) => {
          if (received > from) setAccepted({ session, at: Date.now() });
          acked.current = received;
        })
        .catch((error: unknown) => {
          if (error instanceof RaceRequestError && error.code === "INVALID_PROGRESS") {
            setRejected(error.message);
          }
          // Anything else (timeout, rate limit): the next beat retries.
        })
        .finally(() => {
          inFlight.current = false;
        });
    }, RACE_LIMITS.progressIntervalMs);
    // After a reconnect the server may hold fewer events than we think: start from its count.
    const onReconnect = () => {
      acked.current = 0;
    };
    socket.on("connect", onReconnect);
    return () => {
      clearInterval(timer);
      socket.off("connect", onReconnect);
    };
  }, [socket, session, active, rejected]);

  return {
    rejected,
    lastAcceptedAt: accepted?.session === session ? accepted.at : null,
  };
}
