"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button, ButtonLink } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/features/auth/api";
import { IssuedTestRunner } from "@/features/typing/components/issued-test-runner";
import type { TypingSession } from "@/features/typing/lib/typing-session";

import { useLiveProgress } from "../hooks/use-live-progress";
import { useRaceConnection } from "../hooks/use-race-connection";
import { useRaceRoom } from "../hooks/use-race-room";
import { useServerClock } from "../hooks/use-server-clock";
import { useServerNow } from "../hooks/use-server-now";
import {
  countdownSeconds,
  formatElapsed,
  formatRaceClock,
  invitePath,
  racePhase,
  type RacePhase,
} from "../lib/race";
import { PlayerList } from "./player-list";
import { RaceResults } from "./race-results";
import { RoomSettings } from "./room-settings";

function InviteLink({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="font-mono text-2xl font-semibold tracking-[0.3em]">{code}</span>
      <Button
        variant="secondary"
        onClick={() => {
          void navigator.clipboard
            .writeText(`${window.location.origin}${invitePath(code)}`)
            .then(() => {
              setCopied(true);
              setTimeout(() => {
                setCopied(false);
              }, 2000);
            });
        }}
      >
        {copied ? "Link copied" : "Copy invite link"}
      </Button>
    </div>
  );
}

const VISIBILITY_LABELS = {
  PUBLIC: "Public room",
  PRIVATE: "Private room",
  MATCH: "Matched race",
} as const;

/** The countdown, then the elapsed race time and the time left, on the server's clock. */
function RaceClock({
  phase,
  startsAt,
  now,
}: {
  phase: RacePhase;
  startsAt: number | null;
  now: number;
}) {
  if (phase.kind === "countdown") {
    return (
      <p role="timer" aria-live="assertive" className="text-center text-3xl font-bold tabular-nums">
        {countdownSeconds(phase.remainingMs)}
      </p>
    );
  }
  if (phase.kind !== "racing") return null;
  return (
    <p
      role="timer"
      className="flex justify-center gap-6 text-sm text-fg-muted tabular-nums"
      aria-label="Race timer"
    >
      <span>
        Race time{" "}
        <span className="font-semibold text-fg">{formatElapsed(now - (startsAt ?? now))}</span>
      </span>
      <span>
        Closes in{" "}
        <span className="font-semibold text-fg">{formatRaceClock(phase.remainingMs)}</span>
      </span>
    </p>
  );
}

/**
 * One race room. Everything shown comes from the server: the room state, the start and end
 * times (drawn on the server's clock via the ping offset), the text and the ranking.
 */
export function RaceRoomView({ code }: { code: string }) {
  const router = useRouter();
  const { user } = useAuth();
  const me = user?.username;
  const { socket, status } = useRaceConnection();
  const { clock } = useServerClock();
  const { room, assignment, joinError, actionError, pending, run } = useRaceRoom(
    socket,
    status,
    code,
  );
  const live = room?.state === "COUNTDOWN" || room?.state === "IN_PROGRESS";
  const now = useServerNow(clock?.offsetMs, live);

  const phase = room ? racePhase(room, now) : null;
  const [session, setSession] = useState<TypingSession | null>(null);
  const rejected = useLiveProgress(socket, session, phase?.kind === "racing");

  if (status === "signed-out") {
    return (
      <Alert tone="info">
        <Link href={`/login?next=${encodeURIComponent(invitePath(code))}`} className="underline">
          Sign in
        </Link>{" "}
        to join this race.
      </Alert>
    );
  }
  // Also after a reconnect: the room may have closed meanwhile (e.g. a server restart).
  if (joinError) {
    return (
      <div className="flex flex-col items-start gap-4">
        <Alert tone="error">{joinError}</Alert>
        <ButtonLink href="/race" variant="secondary">
          Back to races
        </ButtonLink>
      </div>
    );
  }
  if (!room || !phase) {
    return (
      <div className="flex items-center gap-2 text-fg-muted">
        <Spinner /> {status === "offline" ? "Reconnecting…" : "Joining the room…"}
      </div>
    );
  }

  const meInRoom = room.players.find((player) => player.username === me);
  const isHost = meInRoom?.isHost === true;
  const header = (
    <div className="flex flex-wrap items-center justify-between gap-4">
      {room.visibility === "MATCH" ? (
        <span className="font-mono text-2xl font-semibold tracking-[0.3em]">{room.code}</span>
      ) : (
        <InviteLink code={room.code} />
      )}
      <div className="flex items-center gap-3 text-sm text-fg-muted">
        {status === "offline" && <span className="text-warning">Reconnecting…</span>}
        <span>{VISIBILITY_LABELS[room.visibility]}</span>
        <Button
          variant="ghost"
          pending={pending === "leave"}
          onClick={() => {
            void run("leave", (actions) => actions.leave()).then(() => {
              router.push("/race");
            });
          }}
        >
          Leave
        </Button>
      </div>
    </div>
  );

  if (phase.kind === "lobby") {
    const others = room.players.length < 2;
    return (
      <div className="flex flex-col gap-6">
        {header}
        <RoomSettings
          room={room}
          editable={isHost && room.visibility === "PRIVATE"}
          onChange={(settings, maxPlayers) => {
            void run("settings", (actions) => actions.settings(settings, maxPlayers));
          }}
        />
        <PlayerList players={room.players} maxPlayers={room.maxPlayers} me={me} view="lobby" />
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant={meInRoom?.ready ? "secondary" : "primary"}
            pending={pending === "ready"}
            onClick={() => {
              void run("ready", (actions) => actions.ready(!meInRoom?.ready));
            }}
          >
            {meInRoom?.ready ? "Not ready" : "I'm ready"}
          </Button>
          {isHost && room.visibility === "PRIVATE" && (
            <Button
              pending={pending === "start"}
              disabled={room.state !== "READY"}
              onClick={() => {
                void run("start", (actions) => actions.start());
              }}
            >
              Start race
            </Button>
          )}
          <p className="text-sm text-fg-muted">
            {others
              ? "Waiting for another player. Share the invite link."
              : room.state === "READY"
                ? room.visibility === "PUBLIC"
                  ? "Everyone is ready. Starting…"
                  : isHost
                    ? "Everyone is ready."
                    : "Everyone is ready. Waiting for the host to start."
                : "The race starts when everyone is ready."}
          </p>
        </div>
        {actionError && <Alert tone="error">{actionError}</Alert>}
      </div>
    );
  }

  if (phase.kind === "cancelled") {
    return (
      <div className="flex flex-col items-start gap-4">
        {header}
        <Alert tone="info">This race was cancelled{phase.reason ? `: ${phase.reason}` : ""}.</Alert>
        <ButtonLink href="/race">Back to races</ButtonLink>
      </div>
    );
  }

  if (phase.kind === "finished") {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <h2 className="text-xl font-semibold">Results</h2>
        <RaceResults players={room.players} me={me} />
        <div className="flex gap-3">
          <ButtonLink href="/race">New race</ButtonLink>
          <ButtonLink href={`/race/results/${room.competitionId}`} variant="secondary">
            Saved results
          </ButtonLink>
        </div>
      </div>
    );
  }

  // Countdown or racing.
  const players = (
    <PlayerList players={room.players} maxPlayers={room.maxPlayers} me={me} view="race" />
  );
  if (!assignment) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        {players}
        <p className="text-sm text-fg-muted">
          {meInRoom ? "Loading the race text…" : "This race has started without you."}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <IssuedTestRunner
        key={assignment.attemptId}
        test={assignment}
        header={header}
        banner={
          <div className="flex flex-col gap-4">
            {players}
            <RaceClock phase={phase} startsAt={room.startsAt} now={now} />
            {rejected && (
              <Alert tone="error">
                The server rejected your progress ({rejected}). This run won&apos;t be ranked.
              </Alert>
            )}
          </div>
        }
        blocked={phase.kind === "countdown"}
        onSession={setSession}
        label="Race"
        onNext={() => undefined}
        nextLabel="Waiting for results"
        renderResult={(saving) => (
          <div className="flex flex-col gap-4">
            {players}
            {saving.status === "error" ? (
              <Alert tone="error">
                Your run couldn&apos;t be scored: {saving.message} It won&apos;t be ranked.
              </Alert>
            ) : saving.status === "saved-unconfirmed" ? (
              <p className="text-sm text-fg-muted">
                Scored. The ranking appears when everyone has finished.
              </p>
            ) : saving.status === "saved" ? (
              <p className="text-sm text-fg-muted">
                Scored: {Math.round(saving.submission.result.wpm)} wpm. The ranking appears when
                everyone has finished.
              </p>
            ) : (
              <p className="text-sm text-fg-muted">Scoring your run…</p>
            )}
          </div>
        )}
        inputLabel="Type the race text"
      />
    </div>
  );
}
