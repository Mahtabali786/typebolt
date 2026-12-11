"use client";

import { RACE_LIMITS, type QueueStatus, type RoomState } from "@typinglab/shared";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import type { AppSocket } from "@/lib/socket";

import { invitePath, raceErrorMessage } from "../lib/race";
import { raceActions } from "../lib/race-actions";

type PartyState =
  | { kind: "idle" }
  | { kind: "searching"; status: QueueStatus }
  | { kind: "ended"; message: string };

/**
 * Searching for a ranked race as a party, from a room: the host starts it, everyone in the
 * room sees it and waits here, and all of them move to the matched race together.
 */
export function PartySearch({
  socket,
  room,
  isHost,
  me,
}: {
  socket: AppSocket;
  room: RoomState;
  isHost: boolean;
  me: string | undefined;
}) {
  const router = useRouter();
  const actions = useMemo(() => raceActions(socket), [socket]);
  const [state, setState] = useState<PartyState>({ kind: "idle" });
  const [pending, setPending] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const onStatus = (status: QueueStatus) => {
      if (status.party.length > 0) setState({ kind: "searching", status });
    };
    const onMatched = ({ code }: { code: string }) => {
      router.push(invitePath(code));
    };
    const onEnded = ({ reason }: { reason: "timeout" | "cancelled" }) => {
      setState((current) =>
        current.kind === "searching"
          ? {
              kind: "ended",
              message:
                reason === "timeout"
                  ? "No opponents found for your party. Try again in a bit."
                  : "The party search was stopped.",
            }
          : current,
      );
    };
    socket.on("queue:status", onStatus);
    socket.on("queue:matched", onMatched);
    socket.on("queue:ended", onEnded);
    return () => {
      socket.off("queue:status", onStatus);
      socket.off("queue:matched", onMatched);
      socket.off("queue:ended", onEnded);
    };
  }, [socket, router]);

  const searching = state.kind === "searching";
  useEffect(() => {
    if (!searching) return;
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => {
      clearInterval(timer);
    };
  }, [searching]);

  const people = room.players.filter((player) => player.outcome !== "LEFT" && !player.virtual);
  const eligible =
    room.visibility !== "MATCH" &&
    !room.practice &&
    people.length >= 2 &&
    people.length < RACE_LIMITS.matchSize &&
    people.every((player) => !player.guest) &&
    room.players.every((player) => !player.virtual);

  if (state.kind === "searching") {
    const waited = Math.max(0, Math.floor((now - state.status.queuedAt) / 1000));
    return (
      <div
        role="status"
        className="flex flex-wrap items-center justify-between gap-3 rounded-(--radius-card) border border-accent/50 bg-accent-soft/60 px-4 py-3 text-sm"
      >
        <span className="flex items-center gap-2.5">
          <span className="relative flex size-2" aria-hidden="true">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent/60" />
            <span className="relative inline-flex size-2 rounded-full bg-accent" />
          </span>
          <span>
            <span className="font-semibold">Searching for a ranked race together</span> ·{" "}
            {state.status.party.join(", ")} · {waited} s
          </span>
        </span>
        <Button
          variant="secondary"
          className="h-8 px-3 text-xs"
          pending={pending}
          onClick={() => {
            setPending(true);
            actions.cancelSearch().then(
              () => {
                setState({ kind: "idle" });
                setPending(false);
              },
              (error: unknown) => {
                setState({ kind: "ended", message: raceErrorMessage(error) });
                setPending(false);
              },
            );
          }}
        >
          Cancel
        </Button>
      </div>
    );
  }
  if (!isHost || !eligible || !me) {
    return state.kind === "ended" ? <p className="text-sm text-warning">{state.message}</p> : null;
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-(--radius-card) border border-border px-4 py-3 text-sm">
      <span className="text-fg-muted">
        {state.kind === "ended" ? (
          <span className="text-warning">{state.message}</span>
        ) : (
          <>
            <span className="font-semibold text-fg">Party of {people.length}.</span> Search for a
            rated race together: you&apos;ll all be in it, against others of similar speed.
          </>
        )}
      </span>
      <Button
        className="h-8 px-3 text-xs"
        pending={pending}
        onClick={() => {
          setPending(true);
          actions.searchAsParty().then(
            (status) => {
              setState({ kind: "searching", status });
              setPending(false);
            },
            (error: unknown) => {
              setState({ kind: "ended", message: raceErrorMessage(error) });
              setPending(false);
            },
          );
        }}
      >
        Find a ranked race together
      </Button>
    </div>
  );
}
