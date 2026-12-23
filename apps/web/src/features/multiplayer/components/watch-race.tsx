"use client";

import {
  isFinalState,
  LANGUAGES,
  type RaceStandingsEvent,
  type RoomState,
} from "@typinglab/shared";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";
import { getSocket } from "@/lib/socket";

import { useServerClock } from "../hooks/use-server-clock";
import { useServerNow } from "../hooks/use-server-now";
import { invitePath, racePhase, raceErrorMessage, unwrapAck } from "../lib/race";
import { RaceFinish } from "./race-finish";
import { RaceTrack } from "./race-track";
import { ServerUpdateNotice } from "./server-update-notice";
import { WatchText } from "./watch-text";

/** Follows room `code` as a spectator: no seat, no account needed. */
function useWatchedRoom(code: string): { room: RoomState | null; error: string | null } {
  const [room, setRoom] = useState<RoomState | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const socket = getSocket();
    const watch = () => {
      socket.emitWithAck("room:watch", { code }).then(
        (ack) => {
          try {
            setRoom(unwrapAck(ack));
            setError(null);
          } catch (failure) {
            setError(raceErrorMessage(failure));
          }
        },
        (failure: unknown) => {
          setError(raceErrorMessage(failure));
        },
      );
    };
    const onState = (next: RoomState) => {
      if (next.code === code) setRoom(next);
    };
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
    socket.on("room:state", onState);
    socket.on("race:standings", onStandings);
    // After a reconnect the subscription is gone: watch again.
    socket.on("connect", watch);
    if (socket.connected) watch();
    else socket.connect();
    return () => {
      socket.off("room:state", onState);
      socket.off("race:standings", onStandings);
      socket.off("connect", watch);
      void socket.emitWithAck("room:unwatch", { code }).catch(() => undefined);
    };
  }, [code]);
  return { room, error };
}

/**
 * A race as a spectator: the track with everyone's live progress and the text with each
 * racer's caret in it, then the results.
 */
export function WatchRaceView({ code }: { code: string }) {
  const { room, error } = useWatchedRoom(code);
  const { clock } = useServerClock();
  const live = room?.state === "COUNTDOWN" || room?.state === "IN_PROGRESS";
  const now = useServerNow(clock?.offsetMs, live);
  if (error) {
    return (
      <div className="flex flex-col gap-4">
        <Alert tone="error">{error}</Alert>
        <Link href="/race" className="text-sm text-accent hover:underline">
          Back to the lobby
        </Link>
      </div>
    );
  }
  if (!room) return <Spinner />;
  const phase = racePhase(room, now);
  const racers = room.players.filter((player) => player.outcome !== "LEFT").length;
  const status =
    phase.kind === "countdown"
      ? `Starts in ${String(Math.ceil(phase.remainingMs / 1000))} s`
      : phase.kind === "racing"
        ? "Racing"
        : isFinalState(room.state)
          ? room.state === "CANCELLED"
            ? "Cancelled"
            : "Finished"
          : "Waiting for racers";
  return (
    <div className="flex flex-col gap-6">
      <ServerUpdateNotice />
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div className="flex flex-col gap-1">
          <span className="flex items-center gap-2 text-xs font-semibold tracking-wide text-accent uppercase">
            <span className="relative flex size-2" aria-hidden="true">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent/60" />
              <span className="relative inline-flex size-2 rounded-full bg-accent" />
            </span>
            Watching
          </span>
          <h1 className="text-xl font-bold">
            {room.tournament
              ? `${room.tournament.name.split(" · ")[0] ?? "Tournament"} · Round ${String(room.tournament.round)}`
              : room.visibility === "MATCH"
                ? "Ranked race"
                : room.quickJoin
                  ? "Quick Join"
                  : "Race"}{" "}
            · {LANGUAGES[room.settings.language].name}
          </h1>
          <p className="text-sm text-fg-muted" role="status" aria-live="polite">
            {racers} {racers === 1 ? "racer" : "racers"} · {status}
          </p>
        </div>
        <div className="flex gap-3 text-sm">
          {!live && !isFinalState(room.state) && (
            <Link href={invitePath(room.code)} className="text-accent hover:underline">
              Join this race
            </Link>
          )}
          <Link href="/race" className="text-accent hover:underline">
            Back to lobby
          </Link>
        </div>
      </div>
      {room.state === "FINISHED" ? (
        <RaceFinish
          room={room}
          me={undefined}
          title="Race"
          actions={[{ label: "Lobby", href: "/race" }]}
          error={null}
        />
      ) : (
        <>
          <RaceTrack players={room.players} me={undefined} racing={phase.kind === "racing"} />
          {/* The text, with every racer's caret where they are in it. */}
          {room.text && live && <WatchText text={room.text} players={room.players} />}
        </>
      )}
    </div>
  );
}
