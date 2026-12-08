"use client";

import { graphemes, LANGUAGES, RACE_LIMITS } from "@typinglab/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";

import { Alert } from "@/components/ui/alert";
import { Button, ButtonLink } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { cx } from "@/lib/cx";
import { useAuth } from "@/features/auth/api";
import { IssuedTestRunner } from "@/features/typing/components/issued-test-runner";
import type { GhostCursor } from "@/features/typing/components/typing-surface";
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
  lobbyStatus,
  racePhase,
  racerCursors,
  type RacePhase,
} from "../lib/race";
import { RaceResults } from "./race-results";
import { useRacerCursors } from "../lib/view-prefs";
import { RaceTrack } from "./race-track";
import { RoomSettings } from "./room-settings";

function InviteLink({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="font-mono text-sm font-semibold tracking-[0.2em]">{code}</span>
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

const RACE_AUTO_START_SECONDS = RACE_LIMITS.publicAutoStartMs / 1000;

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

function Chip({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs text-fg-muted">
      {children}
    </span>
  );
}

/**
 * The race text while the room waits, blurred like an unfocused test. Clicking it marks the
 * player ready (a public room then starts at once if everyone is).
 */
function PreviewText({
  text,
  ready,
  pending,
  onToggle,
}: {
  text: string | null;
  ready: boolean;
  pending: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={pending}
      aria-pressed={ready}
      className="relative w-full rounded-(--radius-card) py-2 text-start"
    >
      <p
        aria-hidden="true"
        className="line-clamp-3 font-mono text-2xl leading-[1.75] text-fg-subtle blur-[3px] select-none"
      >
        {text ?? "Picking the race text for everyone in the room…"}
      </p>
      <span className="absolute inset-0 flex items-center justify-center">
        <span
          className={cx(
            "rounded-full border px-4 py-2 text-sm shadow-sm",
            ready
              ? "border-success/50 bg-surface text-success"
              : "border-border bg-surface text-fg",
          )}
        >
          {ready
            ? "You're ready. Typing starts at GO"
            : "Click here to get ready. Typing starts at GO"}
        </span>
      </span>
    </button>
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
  // A public lobby's start timer ticks too.
  const now = useServerNow(clock?.offsetMs, live || (room?.autoStartAt ?? null) !== null);

  const phase = room ? racePhase(room, now) : null;
  const [session, setSession] = useState<TypingSession | null>(null);
  const rejected = useLiveProgress(socket, session, phase?.kind === "racing");
  const [cursorsOn] = useRacerCursors();
  const textLength = useMemo(
    () => (assignment ? graphemes(assignment.setup.customText.trim()).length : 0),
    [assignment],
  );
  const ghosts: GhostCursor[] | undefined =
    room && phase?.kind === "racing" && cursorsOn === "on"
      ? racerCursors(room.players, me, textLength)
      : undefined;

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
  const host = room.players.find((player) => player.isHost);
  const language = LANGUAGES[room.settings.language].name;
  const title =
    room.visibility === "MATCH"
      ? "Ranked race"
      : room.visibility === "PUBLIC"
        ? `Room of ${host?.displayName ?? "…"}`
        : "Private room";
  const seated = room.players.filter((player) => player.outcome !== "LEFT").length;
  const enough = seated >= 2;
  const canStart = isHost && room.visibility !== "MATCH" && phase.kind === "lobby" && enough;

  const statusText =
    phase.kind === "lobby"
      ? lobbyStatus(room, now, isHost)
      : phase.kind === "countdown"
        ? "Get ready"
        : phase.kind === "racing"
          ? "Racing"
          : phase.kind === "finished"
            ? "Finished"
            : "Cancelled";

  const header = (
    <div className="flex flex-col gap-3 border-b border-border pb-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-bold tracking-tight">
            {title} · {language}
          </h1>
          <Chip>
            {room.settings.text === "passage"
              ? "Prose passage"
              : `${String(room.settings.wordCount)} words`}
          </Chip>
          <Chip>up to {room.maxPlayers} players</Chip>
          {status === "offline" && <span className="text-xs text-warning">Reconnecting…</span>}
        </div>
        <button
          type="button"
          disabled={pending === "leave"}
          onClick={() => {
            void run("leave", (actions) => actions.leave()).then(() => {
              router.push("/race");
            });
          }}
          className="text-sm text-accent hover:underline"
        >
          Back to lobby
        </button>
      </div>
      <div
        role="status"
        aria-live="polite"
        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm"
      >
        <span className="flex items-baseline gap-3">
          <span className="font-semibold">{statusText}</span>
          <span className="text-fg-muted tabular-nums">
            {seated} / {room.maxPlayers} players
          </span>
        </span>
        <span className="flex flex-wrap items-center gap-2">
          {room.visibility === "PRIVATE" && phase.kind === "lobby" && (
            <InviteLink code={room.code} />
          )}
          {canStart && (
            <Button
              pending={pending === "start"}
              onClick={() => {
                void run("start", (actions) => actions.start());
              }}
            >
              Start race
            </Button>
          )}
          {room.visibility === "PUBLIC" && phase.kind === "lobby" && (
            <Chip>Starts {RACE_AUTO_START_SECONDS} s after the 2nd player joins</Chip>
          )}
          {room.visibility === "MATCH" && <Chip>Rated</Chip>}
        </span>
      </div>
    </div>
  );

  if (phase.kind === "lobby") {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <RaceTrack players={room.players} me={me} racing={false} />
        <PreviewText
          text={room.preview}
          ready={meInRoom?.ready === true}
          pending={pending === "ready"}
          onToggle={() => {
            void run("ready", (actions) => actions.ready(!meInRoom?.ready));
          }}
        />
        <p className="text-center text-xs text-fg-muted">
          {room.visibility === "PUBLIC"
            ? "Anyone can join until the race starts. If everyone is ready sooner, it starts at once."
            : isHost
              ? "Share the link. You can start as soon as 2 players are in."
              : "The host starts the race."}
        </p>
        {isHost && room.visibility === "PRIVATE" && (
          <details className="text-sm">
            <summary className="cursor-pointer text-fg-muted select-none">Room settings</summary>
            <div className="mt-3">
              <RoomSettings
                room={room}
                editable
                onChange={(settings, maxPlayers) => {
                  void run("settings", (actions) => actions.settings(settings, maxPlayers));
                }}
              />
            </div>
          </details>
        )}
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
        {room.nextCode && room.visibility === "PRIVATE" && (
          <Alert tone="info">Someone opened a rematch with the same settings. Join them!</Alert>
        )}
        {actionError && <Alert tone="error">{actionError}</Alert>}
        <div className="flex flex-wrap gap-3">
          {room.visibility === "MATCH" ? (
            <ButtonLink href="/race">Find new opponents</ButtonLink>
          ) : (
            <Button
              pending={pending === "rematch"}
              onClick={() => {
                void run("rematch", (actions) => actions.rematch()).then((next) => {
                  if (next) router.push(invitePath(next.code));
                });
              }}
            >
              {room.visibility === "PUBLIC"
                ? "Next race"
                : room.nextCode
                  ? "Join the rematch"
                  : "Race again"}
            </Button>
          )}
          <ButtonLink href="/race" variant="secondary">
            Lobby
          </ButtonLink>
          <ButtonLink href={`/race/results/${room.competitionId}`} variant="secondary">
            Saved results
          </ButtonLink>
        </div>
      </div>
    );
  }

  // Countdown or racing.
  const players = <RaceTrack players={room.players} me={me} racing={phase.kind === "racing"} />;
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
        ghosts={ghosts}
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
