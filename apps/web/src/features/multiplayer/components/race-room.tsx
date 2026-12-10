"use client";

import { graphemes, LANGUAGES, RACE_LIMITS, type RoomState } from "@typinglab/shared";
import { useRouter } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";

import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Button, ButtonLink } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { cx } from "@/lib/cx";
import { useAppearanceStore } from "@/stores/appearance-store";
import { useAuth, useStartGuest } from "@/features/auth/api";
import { errorMessage } from "@/lib/api-client";
import { IssuedTestRunner } from "@/features/typing/components/issued-test-runner";
import type { GhostCursor } from "@/features/typing/components/typing-surface";
import { useTypingPreferences } from "@/features/typing/hooks/use-typing-preferences";
import { useMotion } from "@/features/typing/lib/motion";
import type { TypingSession } from "@/features/typing/lib/typing-session";

import { useLiveProgress } from "../hooks/use-live-progress";
import { useRaceConnection } from "../hooks/use-race-connection";
import { useRaceRoom } from "../hooks/use-race-room";
import { useServerClock } from "../hooks/use-server-clock";
import { useServerNow } from "../hooks/use-server-now";
import {
  countdownSeconds,
  invitePath,
  lobbyStatus,
  racePhase,
  racerCursors,
  type RacePhase,
} from "../lib/race";
import { RaceFinish, type FinishAction } from "./race-finish";
import { RaceDisplaySettings } from "./race-display-settings";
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

/** Signed out on an invitation: race straight away as a guest, or sign in first. */
function GuestJoin({ code }: { code: string }) {
  const guest = useStartGuest();
  return (
    <div className="flex flex-col items-start gap-4 rounded-(--radius-card) border border-border bg-surface p-5">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold">You&apos;re invited to a race</h1>
        <p className="text-sm text-fg-muted">
          Join as a guest with a generated name, or sign in to keep the result on your profile.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          pending={guest.isPending}
          onClick={() => {
            guest.mutate();
          }}
        >
          Join as a guest
        </Button>
        <ButtonLink
          href={`/login?next=${encodeURIComponent(invitePath(code))}`}
          variant="secondary"
        >
          Sign in
        </ButtonLink>
      </div>
      {guest.error && <Alert tone="error">{errorMessage(guest.error)}</Alert>}
    </div>
  );
}

/** How long "GO!" stays up after the start. */
const GO_MS = 800;
/** The big centre countdown shows for the last seconds only. */
const OVERLAY_MS = 3000;

/** Everyone in the room as overlapping avatars; the player's own one is ringed. */
function PlayerStack({ players, me }: { players: RoomState["players"]; me: string | undefined }) {
  const shown = players.slice(0, 6);
  const more = players.length - shown.length;
  return (
    <span className="flex items-center -space-x-2" aria-hidden="true">
      {shown.map((player) => (
        <span
          key={player.username}
          title={player.displayName}
          className={cx(
            "rounded-full ring-2",
            player.username === me ? "z-10 ring-accent" : "ring-bg",
          )}
        >
          <Avatar name={player.displayName} url={player.avatarUrl} size="sm" />
        </span>
      ))}
      {more > 0 && (
        <span className="flex size-8 items-center justify-center rounded-full bg-surface-muted text-xs font-semibold text-fg-muted ring-2 ring-bg">
          +{more}
        </span>
      )}
    </span>
  );
}

/**
 * The countdown as a line under the header: full when it starts, empty at GO (server clock).
 * Silent elsewhere.
 */
function StartBar({ room, now }: { room: RoomState; now: number }) {
  const counting =
    room.state === "COUNTDOWN" && room.startsAt !== null && room.countdownStartedAt !== null;
  const total = counting ? Math.max(1, (room.startsAt ?? 0) - (room.countdownStartedAt ?? 0)) : 1;
  const share = counting ? Math.min(1, Math.max(0, ((room.startsAt ?? 0) - now) / total)) : 0;
  return (
    <div aria-hidden="true" className="relative h-px w-full bg-border">
      <span
        className="absolute inset-y-[-1px] left-0 rounded-full bg-accent transition-[width] duration-200 ease-linear"
        style={{ width: `${String(share * 100)}%` }}
      />
    </div>
  );
}

/**
 * The countdown, over the page: 3, 2, 1 on the server's clock, so every player sees the same
 * number at the same moment, then "GO!" for a moment as typing opens. Nothing is shown while
 * racing: there is no running clock.
 */
function CountdownOverlay({
  phase,
  startsAt,
  now,
  animate,
  cinematic,
}: {
  phase: RacePhase;
  startsAt: number | null;
  now: number;
  animate: boolean;
  /** Letterbox bars and a vignette during the countdown, opening at GO (Appearance). */
  cinematic: boolean;
}) {
  const go = phase.kind === "racing" && startsAt !== null && now - startsAt < GO_MS;
  // The header counts the longer waits ("Starts in 9"); the big numbers are the last three.
  const final = phase.kind === "countdown" && phase.remainingMs <= OVERLAY_MS;
  if (!final && !go) return null;
  const label = phase.kind === "countdown" ? String(countdownSeconds(phase.remainingMs)) : "GO!";
  return (
    <div
      role="timer"
      aria-live="assertive"
      aria-label={phase.kind === "countdown" ? `Starting in ${label}` : "Go"}
      className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center"
    >
      {cinematic && animate && (
        <>
          <span className="rt-vignette" style={{ opacity: go ? 0 : 1 }} />
          <span
            className="rt-letterbox top-0 animate-[rt-bars-top_0.7s_cubic-bezier(0.2,0.7,0.2,1)_both]"
            style={go ? { transform: "translateY(-100%)" } : undefined}
          />
          <span
            className="rt-letterbox bottom-0 animate-[rt-bars-bottom_0.7s_cubic-bezier(0.2,0.7,0.2,1)_both]"
            style={go ? { transform: "translateY(100%)" } : undefined}
          />
        </>
      )}
      <span
        // A new element per number: each one pops in on its own.
        key={label}
        className={cx(
          "flex size-36 items-center justify-center rounded-full font-black tracking-tight tabular-nums shadow-2xl ring-1 backdrop-blur-md",
          go
            ? "bg-success/90 text-5xl text-white ring-success/40"
            : "bg-surface/85 text-7xl text-fg ring-border",
          animate && "animate-[tl-count_0.9s_cubic-bezier(0.22,1,0.36,1)_both]",
        )}
      >
        {label}
      </span>
    </div>
  );
}

function Chip({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs text-fg-muted">
      {children}
    </span>
  );
}

/** The race text while the room waits, blurred like an unfocused test. */
function PreviewText({ text, note }: { text: string | null; note: string }) {
  return (
    <div className="relative w-full rounded-(--radius-card) py-2">
      <p
        aria-hidden="true"
        className="line-clamp-3 font-mono text-2xl leading-[1.75] text-fg-subtle blur-[3px] select-none"
      >
        {text ?? "Picking the race text for everyone in the room…"}
      </p>
      <span className="absolute inset-0 flex items-center justify-center">
        <span className="rounded-full border border-border bg-surface px-4 py-2 text-sm text-fg shadow-sm">
          {note}
        </span>
      </span>
    </div>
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
  const { room, assignment, joinError, removed, actionError, pending, run } = useRaceRoom(
    socket,
    status,
    code,
  );
  const live = room?.state === "COUNTDOWN" || room?.state === "IN_PROGRESS";
  const now = useServerNow(clock?.offsetMs, live);
  const { preferences } = useTypingPreferences();
  const motion = useMotion(preferences.display);
  const raceEffects = useAppearanceStore((state) => state.appearance.raceEffects);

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

  if (status === "signed-out") return <GuestJoin code={code} />;
  if (removed) {
    const quick = () => {
      void run("quick", (actions) => actions.quick(room?.settings.language ?? "en")).then(
        (next) => {
          if (next) router.push(invitePath(next.code));
        },
      );
    };
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-3 rounded-(--radius-card) border border-error/40 bg-error/10 p-4"
      >
        <p className="text-sm">
          You were removed from the race for being inactive. Your result wasn&apos;t saved.
        </p>
        <span className="flex gap-2">
          <Button pending={pending === "quick"} onClick={quick}>
            Quick Join
          </Button>
          <ButtonLink href="/race" variant="secondary">
            Back to lobby
          </ButtonLink>
        </span>
      </div>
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
  const countdown = (
    <CountdownOverlay
      phase={phase}
      startsAt={room.startsAt}
      now={now}
      animate={motion !== null}
      cinematic={raceEffects.includes("start-cinematic")}
    />
  );
  const language = LANGUAGES[room.settings.language].name;
  const title =
    room.visibility === "MATCH"
      ? "Ranked race"
      : room.quickJoin
        ? "Quick Join"
        : room.visibility === "PUBLIC"
          ? `Room of ${host?.displayName ?? "…"}`
          : "Private room";
  const present = room.players.filter((player) => player.outcome !== "LEFT");
  const seated = room.players.filter((player) => player.outcome !== "LEFT").length;

  const statusText =
    phase.kind === "lobby"
      ? lobbyStatus(room, me)
      : phase.kind === "countdown"
        ? "Get ready"
        : phase.kind === "racing"
          ? "Racing"
          : phase.kind === "finished"
            ? "Finished"
            : "Cancelled";

  const header = (
    <div className="flex flex-col gap-3">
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
          {room.visibility === "PRIVATE" && <Chip>Link only</Chip>}
          {isHost && room.visibility !== "MATCH" && (
            <span className="rounded-full border border-accent/50 bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent">
              You are host
            </span>
          )}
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
        <span className="flex flex-wrap items-center gap-3">
          <PlayerStack players={present} me={me} />
          <span>
            <span className="font-semibold tabular-nums">{seated}</span>
            <span className="text-fg-muted tabular-nums">/{room.maxPlayers}</span>
            <span className="text-fg-muted"> · </span>
            <span className="font-semibold">{statusText}</span>
          </span>
          {phase.kind === "countdown" && (
            <span className="rounded-full border border-warning/60 bg-warning/10 px-2.5 py-0.5 text-xs font-semibold text-warning tabular-nums">
              Starts in {countdownSeconds(phase.remainingMs)}
            </span>
          )}
        </span>
        <span className="flex flex-wrap items-center gap-2">
          {room.visibility === "PRIVATE" && phase.kind === "lobby" && (
            <InviteLink code={room.code} />
          )}
          {phase.kind === "lobby" && room.visibility !== "MATCH" && (
            <Chip>
              {room.startMode === "host"
                ? "Starts on its own when the room is full"
                : `Starts ${String(Math.round(RACE_LIMITS.quickJoinWindowMs / 1000))} s after the 2nd player joins`}
            </Chip>
          )}
          {phase.kind === "lobby" && isHost && room.startMode === "host" && (
            <Button
              className="h-8 px-3 text-xs"
              disabled={seated < RACE_LIMITS.minPlayers}
              pending={pending === "start"}
              title={
                seated < RACE_LIMITS.minPlayers ? "Wait for a second player to join" : undefined
              }
              onClick={() => {
                void run("start", (actions) => actions.start());
              }}
            >
              Start race
            </Button>
          )}
          {room.visibility === "MATCH" && <Chip>Rated</Chip>}
        </span>
      </div>
      <StartBar room={room} now={now} />
    </div>
  );

  if (phase.kind === "lobby") {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <RaceTrack
          players={room.players}
          me={me}
          racing={false}
          controls={<RaceDisplaySettings />}
        />
        <PreviewText
          text={room.preview}
          note={
            room.startMode === "auto" && seated < RACE_LIMITS.minPlayers
              ? "The race starts as soon as a 2nd player joins"
              : statusText
          }
        />
        <p className="text-center text-xs text-fg-muted">
          {room.startMode === "host"
            ? isHost
              ? "Start the race when everyone's in. It also starts by itself once the room is full."
              : "The host starts the race when everyone's in."
            : room.visibility === "PUBLIC"
              ? "Anyone can join, even during the countdown. Everyone starts together."
              : "Share the link. The countdown starts when your friend joins; others can still join during it."}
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

  const rematch = () => {
    void run("rematch", (actions) => actions.rematch()).then((next) => {
      if (next) router.push(invitePath(next.code));
    });
  };
  const quickJoin = () => {
    void run("quick", (actions) => actions.quick(room.settings.language)).then((next) => {
      if (next) router.push(invitePath(next.code));
    });
  };
  const finishActions: FinishAction[] =
    room.visibility === "MATCH"
      ? [
          { label: "Find new opponents", href: "/race" },
          { label: "Lobby", href: "/race" },
        ]
      : [
          {
            label: room.nextCode ? "Join the rematch" : "Rematch",
            pending: pending === "rematch",
            onClick: rematch,
          },
          { label: "Quick Join", pending: pending === "quick", onClick: quickJoin },
        ];
  const finishView = (
    <RaceFinish
      room={room}
      me={me}
      title={title}
      actions={finishActions}
      error={actionError && <Alert tone="error">{actionError}</Alert>}
    />
  );

  if (phase.kind === "finished") {
    return (
      <div className="flex flex-col gap-6">
        {header}
        {room.nextCode && room.visibility !== "MATCH" && (
          <Alert tone="info">Someone opened a rematch with the same settings. Join them!</Alert>
        )}
        {finishView}
      </div>
    );
  }

  // Countdown or racing.
  const players = (
    <RaceTrack
      players={room.players}
      me={me}
      racing={phase.kind === "racing"}
      controls={<RaceDisplaySettings />}
    />
  );
  // Through while others still race: the results so far, with the race going on below.
  if (meInRoom?.result) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        {finishView}
        {players}
      </div>
    );
  }
  if (!assignment) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        {countdown}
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
            {countdown}
            {players}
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
        hideClock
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
