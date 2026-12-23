"use client";

import {
  graphemes,
  LANGUAGES,
  RACE_LIMITS,
  type RaceEmote,
  type RoomState,
} from "@typinglab/shared";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState, type ReactNode } from "react";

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
import { useRaceSounds } from "../hooks/use-race-sounds";
import { useRoomEmotes } from "../hooks/use-room-emotes";
import { raceActions } from "../lib/race-actions";
import { useServerClock } from "../hooks/use-server-clock";
import { useServerNow } from "../hooks/use-server-now";
import {
  countdownSeconds,
  invitePath,
  lobbyStatus,
  RACE_MODE_OPTIONS,
  racePhase,
  racerCursors,
  serverNow,
  type RacePhase,
} from "../lib/race";
import { RaceFinish, type FinishAction } from "./race-finish";
import { RunSummary } from "./run-summary";
import { RaceDisplaySettings } from "./race-display-settings";
import { useRacerCursors } from "../lib/view-prefs";
import { RaceTrack, RaceViewControls } from "./race-track";
import { ServerUpdateNotice } from "./server-update-notice";
import { RoomSettings } from "./room-settings";
import { PartySearch } from "./party-search";
import { InviteFriends, InviteNotices } from "./room-invites";
import { EmoteBar, ReactionFeed } from "./room-reactions";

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

/** The big centred number shows only for the last seconds of the countdown. */
const OVERLAY_FROM_MS = 3_000;

/**
 * The whole countdown as a small bar in the room's status line: it fills from the moment
 * the second player is in until the start (server clock), its colour fading from amber to
 * green, with the seconds left beside it.
 */
function StartProgress({ room, now }: { room: RoomState; now: number }) {
  if (room.state !== "COUNTDOWN" || room.startsAt === null || room.countdownStartedAt === null) {
    return null;
  }
  const total = Math.max(1, room.startsAt - room.countdownStartedAt);
  const remaining = Math.max(0, room.startsAt - now);
  const done = Math.min(1, 1 - remaining / total);
  const color = `color-mix(in oklch, var(--tl-success) ${String(Math.round(done * 100))}%, var(--tl-warning))`;
  return (
    <span className="flex items-center gap-2.5" aria-hidden="true">
      <span className="relative h-1.5 w-[min(14rem,36vw)] overflow-hidden rounded-full bg-fg/10">
        <span
          className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-200 ease-linear motion-reduce:transition-none"
          style={{
            width: `${String(done * 100)}%`,
            background: `linear-gradient(90deg, color-mix(in oklch, ${color} 35%, transparent), ${color})`,
          }}
        />
      </span>
      <span className="min-w-[2.5ch] text-xs font-semibold tabular-nums" style={{ color }}>
        {countdownSeconds(remaining)}s
      </span>
    </span>
  );
}

/** The idle warning shows for the last seconds before the server removes the racer. */
const WARN_MS = 15_000;

/**
 * "Are you still there?": pinned to the top while the racer has typed nothing for a while,
 * counting down to the moment the server takes them out of the race. Typing clears it.
 */
function InactivityWarning({ remainingMs }: { remainingMs: number }) {
  const seconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const share = Math.min(1, Math.max(0, remainingMs / WARN_MS));
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-4 pt-3">
      <div
        role="alert"
        className="pointer-events-auto w-full max-w-xl animate-[tl-drop-in_0.3s_ease-out_both] overflow-hidden rounded-xl border border-warning/50 bg-surface/80 shadow-2xl backdrop-blur-xl"
      >
        <div className="flex items-center gap-4 px-4 py-3">
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-warning/15 text-warning"
          >
            <svg viewBox="0 0 20 20" className="size-5 fill-current">
              <path d="M10 2.5 1.5 17h17L10 2.5Zm-.9 5h1.8l-.2 5h-1.4l-.2-5Zm.9 8.1a1.05 1.05 0 1 1 0-2.1 1.05 1.05 0 0 1 0 2.1Z" />
            </svg>
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="font-semibold">Are you still there?</span>
            <span className="text-sm text-fg-muted">
              Type to stay in the race. Inactive racers are removed and their result isn&apos;t
              saved.
            </span>
          </span>
          <span className="flex flex-col items-center leading-none">
            <span className="text-2xl font-bold text-warning tabular-nums">{seconds}</span>
            <span className="text-[10px] text-fg-muted">seconds</span>
          </span>
        </div>
        <div aria-hidden="true" className="h-1 bg-warning/15">
          <span
            className="block h-full bg-warning transition-[width] duration-200 ease-linear"
            style={{ width: `${String(share * 100)}%` }}
          />
        </div>
      </div>
    </div>
  );
}

/**
 * The last three seconds before the start, over the page: a frosted backdrop and a big
 * 3, 2, 1 on the server's clock, so every player sees the same number at the same moment.
 * At the start it is gone at once and typing opens (only the glass fades out behind).
 * It never takes clicks: the text below can be clicked to get ready.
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
  /** Letterbox bars and a vignette during the countdown, opening at the start (Appearance). */
  cinematic: boolean;
}) {
  const showing = phase.kind === "countdown" && phase.remainingMs <= OVERLAY_FROM_MS;
  const clearing = phase.kind === "racing" && startsAt !== null && now - startsAt < GO_MS;
  if (!showing && !clearing) return null;
  const seconds = showing ? Math.max(1, countdownSeconds(phase.remainingMs)) : 0;
  // Amber at 3, green at 1.
  const color =
    seconds >= 3
      ? "var(--tl-warning)"
      : seconds === 2
        ? "color-mix(in oklch, var(--tl-warning) 50%, var(--tl-success))"
        : "var(--tl-success)";
  return (
    <div
      role="timer"
      aria-live="assertive"
      aria-label={showing ? `Starting in ${String(seconds)}` : "Go"}
      className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center"
    >
      <span
        aria-hidden="true"
        className={cx(
          "absolute inset-0 bg-bg/40 backdrop-blur-md transition-opacity duration-300",
          animate && "animate-[tl-fade-in_0.3s_ease-out_both]",
        )}
        style={{ opacity: showing ? 1 : 0 }}
      />
      {cinematic && animate && (
        <>
          <span className="rt-vignette" style={{ opacity: showing ? 1 : 0 }} />
          <span
            className="rt-letterbox top-0 animate-[rt-bars-top_0.7s_cubic-bezier(0.2,0.7,0.2,1)_both]"
            style={showing ? undefined : { transform: "translateY(-100%)" }}
          />
          <span
            className="rt-letterbox bottom-0 animate-[rt-bars-bottom_0.7s_cubic-bezier(0.2,0.7,0.2,1)_both]"
            style={showing ? undefined : { transform: "translateY(100%)" }}
          />
        </>
      )}
      {showing && (
        <span
          // A new element per number: each one pops in on its own.
          key={seconds}
          aria-hidden="true"
          className={cx(
            "relative text-[9rem] leading-none font-black tracking-tight tabular-nums drop-shadow-[0_4px_32px_rgb(0_0_0/0.35)] sm:text-[11rem]",
            animate && "animate-[tl-count_0.9s_cubic-bezier(0.22,1,0.36,1)_both]",
          )}
          style={{ color }}
        >
          {seconds}
        </span>
      )}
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
  const emotes = useRoomEmotes(socket, code);
  useRaceSounds(room, phase, me);
  const sendEmote = useCallback((emote: RaceEmote) => raceActions(socket).emote(emote), [socket]);
  const [session, setSession] = useState<TypingSession | null>(null);
  const { rejected, lastAcceptedAt } = useLiveProgress(socket, session, phase?.kind === "racing");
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
  // Also after a reconnect: the room may have closed meanwhile (e.g. a server restart). A
  // player who had finished keeps their run on screen: it was scored, only the race is gone.
  const ownRun = session?.result ?? null;
  if (joinError && ownRun) {
    return (
      <div className="flex flex-col items-start gap-4">
        <div className="w-full">
          <RunSummary
            result={ownRun}
            saving={{ status: "guest" }}
            note={
              <span>
                The race was interrupted ({joinError}), so it has no final ranking. Your run still
                counts as a typing test.
              </span>
            }
          />
        </div>
        <ButtonLink href="/race" variant="secondary">
          Back to races
        </ButtonLink>
      </div>
    );
  }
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
  const title = room.tournament
    ? `${room.tournament.name.split(" · ")[0] ?? "Tournament"} · Round ${String(room.tournament.round)}`
    : room.visibility === "MATCH"
      ? "Ranked race"
      : room.practice
        ? "Ghost race"
        : room.quickJoin
          ? "Quick Join"
          : room.visibility === "PUBLIC"
            ? `Room of ${host?.displayName ?? "…"}`
            : "Private room";
  const present = room.players.filter((player) => player.outcome !== "LEFT");
  const seated = room.players.filter((player) => player.outcome !== "LEFT").length;

  // Counting down or typing: the track says it all. Once the player is through, the status
  // row is back (the results page keeps it), so the race ending doesn't push the page down.
  const onTrack =
    (phase.kind === "countdown" || phase.kind === "racing") &&
    !room.players.some((player) => player.username === me && player.result !== null);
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

  const meInRoomNow = room.players.find((player) => player.username === me);
  // Reactions while waiting and once through: never while the player is typing.
  const canEmote =
    meInRoomNow !== undefined &&
    meInRoomNow.outcome !== "LEFT" &&
    (phase.kind === "lobby" || phase.kind === "finished" || meInRoomNow.result !== null);
  const trackControls = (
    <>
      {canEmote && <EmoteBar onSend={sendEmote} />}
      <RaceDisplaySettings />
    </>
  );
  const header = (
    <div className="flex flex-col gap-3">
      <ReactionFeed shown={emotes} players={room.players} me={me} />
      <InviteNotices socket={socket} current={room.code} />
      <ServerUpdateNotice />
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
          {room.settings.mode !== "standard" && (
            <span className="rounded-full border border-accent/50 bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent">
              {RACE_MODE_OPTIONS.find((option) => option.value === room.settings.mode)?.label} ·{" "}
              {RACE_MODE_OPTIONS.find((option) => option.value === room.settings.mode)?.hint}
            </span>
          )}
          {room.practice ? (
            <Chip>Just you · not rated</Chip>
          ) : (
            <Chip>up to {room.maxPlayers} players</Chip>
          )}
          {room.visibility === "PRIVATE" && !room.practice && <Chip>Link only</Chip>}
          {isHost && room.visibility !== "MATCH" && !room.practice && (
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
      {/* While counting down and racing the track below says it all: the status row steps
          aside (still announced), so the text sits higher on the screen. */}
      {onTrack && (
        <p role="status" aria-live="polite" className="sr-only">
          {statusText}
          {phase.kind === "countdown" &&
            `: starts in ${String(countdownSeconds(phase.remainingMs))} seconds`}
        </p>
      )}
      <div
        role={onTrack ? undefined : "status"}
        aria-live={onTrack ? undefined : "polite"}
        className={cx(
          "flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm",
          onTrack && "hidden",
        )}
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
            <>
              <span className="sr-only">
                Starts in {countdownSeconds(phase.remainingMs)} seconds
              </span>
              <StartProgress room={room} now={now} />
            </>
          )}
        </span>
        <span className="flex flex-wrap items-center gap-2">
          {room.visibility === "PRIVATE" && phase.kind === "lobby" && (
            <InviteLink code={room.code} />
          )}
          {phase.kind === "lobby" && room.visibility !== "MATCH" && (
            <Chip>
              {room.quickJoin && room.players.every((player) => !player.virtual) && seated === 1
                ? "Waiting for players…"
                : room.startMode === "host"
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
          {room.visibility === "MATCH" && !room.tournament && <Chip>Rated</Chip>}
          {room.tournament && <Chip>Winner goes through</Chip>}
        </span>
      </div>
      {phase.kind === "lobby" &&
        user &&
        !user.isGuest &&
        room.visibility !== "MATCH" &&
        !room.practice &&
        seated < room.maxPlayers && <InviteFriends socket={socket} code={room.code} />}
      {phase.kind === "lobby" && user && !user.isGuest && (
        <PartySearch socket={socket} room={room} isHost={isHost} me={me} />
      )}
      {!onTrack && <div aria-hidden="true" className="h-px w-full bg-border" />}
    </div>
  );

  if (phase.kind === "lobby") {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <RaceTrack players={room.players} me={me} racing={false} controls={trackControls} />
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

  // Only a ghost race can be run again: the same rival, or your own best run.
  const raceGhostAgain = () => {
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
          ...(room.practice
            ? [
                {
                  label: "Race the ghost again",
                  pending: pending === "rematch",
                  onClick: raceGhostAgain,
                },
              ]
            : []),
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

  // The results page. Being through while others race and the race ending render exactly
  // this tree, so when the last racer finishes the results update in place: a different
  // layout would make React rebuild them (the page flashing, the celebration replaying and
  // the scroll jumping back).
  const resultsPage = (
    <div className="flex flex-col gap-6">
      {header}
      {finishView}
    </div>
  );
  if (phase.kind === "finished") return resultsPage;

  // Countdown or racing. While the clock counts down, the players and the start bar hold the
  // track's place; when it ends, the track takes over. The track keeps its space all along
  // (just unseen), so the text never moves when the race starts.
  const startRow = (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <PlayerStack players={present} me={me} />
      <span>
        <span className="font-semibold tabular-nums">{seated}</span>
        <span className="text-fg-muted tabular-nums">/{room.maxPlayers}</span>
        <span className="text-fg-muted"> · </span>
        <span className="font-semibold">{statusText}</span>
      </span>
      {phase.kind === "countdown" && <StartProgress room={room} now={now} />}
    </div>
  );
  const players = (
    <RaceTrack
      players={room.players}
      me={me}
      racing={phase.kind === "racing"}
      controls={trackControls}
      live
    />
  );
  // While typing, the view controls sit at the end of the race's own stats row instead.
  const typingTrack = (
    <RaceTrack
      players={room.players}
      me={me}
      racing={phase.kind === "racing"}
      live
      controlsElsewhere
    />
  );
  // Through while others still race: the results alone. Their podium and table already follow
  // the racers still typing (progress rings, "still racing · 43%"), so a live track below
  // would list every racer a third time.
  if (meInRoom?.result) return resultsPage;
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

  // Typed nothing for a while: warn before the server takes the racer out.
  const activityAt = Math.max(
    room.startsAt ?? now,
    lastAcceptedAt === null ? 0 : serverNow(clock?.offsetMs, lastAcceptedAt),
  );
  const idleLeftMs = activityAt + RACE_LIMITS.inactiveMs - now;
  // Knockout or sudden death: once out, the run stops counting and the text locks; the race
  // plays on for the others.
  const outMode = room.settings.mode === "knockout" || room.settings.mode === "sudden-death";
  const knockedOut = outMode && meInRoom?.out === true && (session?.result ?? null) === null;
  const idle =
    phase.kind === "racing" &&
    !knockedOut &&
    (session?.result ?? null) === null &&
    idleLeftMs <= WARN_MS;

  return (
    <div className="flex flex-col gap-6">
      {idle && <InactivityWarning remainingMs={idleLeftMs} />}
      <IssuedTestRunner
        key={assignment.attemptId}
        test={assignment}
        header={header}
        dense
        statsExtra={<RaceViewControls extra={trackControls} />}
        banner={
          <div className="flex flex-col gap-4">
            {countdown}
            {phase.kind === "countdown" ? (
              <div className="relative">
                <div className="invisible" aria-hidden="true">
                  {typingTrack}
                </div>
                <div className="absolute inset-0 flex items-center">{startRow}</div>
              </div>
            ) : (
              typingTrack
            )}
            {knockedOut && (
              <Alert tone="info">
                {room.settings.mode === "sudden-death"
                  ? "You're out: one mistake ends the run in sudden death. You're ranked by how far you got. Watch who stays clean."
                  : "You're knocked out: you were furthest behind. Watch who survives."}
              </Alert>
            )}
            {rejected && (
              <Alert tone="error">
                The server rejected your progress ({rejected}). This run won&apos;t be ranked.
              </Alert>
            )}
          </div>
        }
        blocked={phase.kind === "countdown" || knockedOut}
        onSession={setSession}
        ghosts={ghosts}
        hideClock
        label="Race"
        onNext={() => undefined}
        nextLabel="Waiting for results"
        renderResult={(saving, result) => (
          <div className="flex flex-col gap-4">
            <RunSummary result={result} saving={saving} />
            {players}
          </div>
        )}
        inputLabel="Type the race text"
      />
    </div>
  );
}
