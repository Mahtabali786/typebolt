"use client";

import {
  LANGUAGE_CODES,
  LANGUAGES,
  RACE_LIMITS,
  type LanguageCode,
  type PublicRoomSummary,
  type QueueStatus,
  type RaceFace,
  type RoomState,
} from "@typinglab/shared";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { useAuth, useStartGuest } from "@/features/auth/api";
import { errorMessage } from "@/lib/api-client";
import { whenSocketSignedIn } from "@/lib/socket";
import { cx } from "@/lib/cx";

import { DivisionBadge } from "@/components/ui/division-badge";
import { usePublicRooms, useRaceLiveStats, useRaceSeason } from "../api";
import { useMatchmaking } from "../hooks/use-matchmaking";
import { useRaceConnection } from "../hooks/use-race-connection";
import { formatElapsed, invitePath, raceErrorMessage } from "../lib/race";
import { raceActions } from "../lib/race-actions";
import { DailyRaceCard } from "@/features/contests/components/daily-race-card";

import { CreateRoomDialog } from "./create-room-dialog";

import { GhostDialog } from "./ghost-dialog";
import { InviteNotices } from "./room-invites";
import { ServerUpdateNotice } from "./server-update-notice";
import { OnlinePlayers } from "./online-players";
import { QuickJoinButton } from "./quick-join-button";
import { RacesPlayed } from "./races-played";

const LANGUAGE_COUNT = LANGUAGE_CODES.length;

/**
 * A profile's "Race their ghost" (/race?ghost=name) opens the picker with that player filled
 * in. On its own, so that only this waits for the address: the lobby stays in the page's HTML.
 */
function GhostFromLink({ onChoose }: { onChoose: (username: string) => void }) {
  const username = useSearchParams().get("ghost");
  useEffect(() => {
    if (username) onChoose(username);
  }, [username, onChoose]);
  return null;
}

/** Overlapping avatars, as a compact "who's here" strip. */
function Faces({ faces, size = "sm" }: { faces: RaceFace[]; size?: "xs" | "sm" }) {
  if (faces.length === 0) return null;
  return (
    <span className="flex -space-x-2">
      {faces.map((face, index) => (
        <span
          key={`${face.name}-${String(index)}`}
          title={face.name}
          className="rounded-full ring-2 ring-bg"
        >
          <Avatar name={face.name} url={face.avatarUrl} size={size} />
        </span>
      ))}
    </span>
  );
}

/** "Starting in 8 s" counted down locally from the list's last refresh; "Racing" with the leader's progress. */
function RoomStatus({ room, fetchedAt }: { room: PublicRoomSummary; fetchedAt: number }) {
  if (room.progress !== null) {
    return (
      <span className="flex flex-col gap-1">
        <span className="text-fg-muted">Racing</span>
        <span
          role="progressbar"
          aria-label="Leader's progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(room.progress * 100)}
          className="h-1 w-24 overflow-hidden rounded-full bg-surface-muted"
        >
          <span
            className="block h-full rounded-full bg-accent/70 transition-[width] duration-700"
            style={{ width: `${String(Math.max(3, room.progress * 100))}%` }}
          />
        </span>
      </span>
    );
  }
  return <CountdownStatus room={room} fetchedAt={fetchedAt} />;
}

function CountdownStatus({ room, fetchedAt }: { room: PublicRoomSummary; fetchedAt: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (room.startsInMs === null) return;
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 500);
    return () => {
      clearInterval(timer);
    };
  }, [room.startsInMs]);
  if (room.startsInMs === null) return <span className="text-fg-muted">Waiting</span>;
  const remainingMs = Math.max(0, room.startsInMs - Math.max(0, now - fetchedAt));
  const left = Math.ceil(remainingMs / 1000);
  // The bar drains over Quick Join's window (the longest countdown a listed room has).
  const share = Math.min(1, remainingMs / RACE_LIMITS.quickJoinWindowMs);
  return (
    <span className="flex flex-col gap-1">
      <span className="font-medium text-warning">
        {left > 0 ? `Starting · ${String(left)} s` : "Starting"}
      </span>
      <span aria-hidden="true" className="h-1 w-24 overflow-hidden rounded-full bg-surface-muted">
        <span
          className="block h-full rounded-full bg-warning transition-[width] duration-500 ease-linear"
          style={{ width: `${String(share * 100)}%` }}
        />
      </span>
    </span>
  );
}

/** One listed room: language, name, who's in, how full, its status and the way in. */
function RoomRow({ room, fetchedAt }: { room: PublicRoomSummary; fetchedAt: number }) {
  const open = room.visibility === "PUBLIC";
  const racing = room.progress !== null;
  const lang = LANGUAGES[room.settings.language];
  const title = !open ? "Private room" : room.quickJoin ? "Quick Join" : `Room of ${room.host}`;
  const detail = [
    lang.nativeName,
    !open ? "link only" : racing ? null : room.quickJoin ? null : "public",
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <li
      className={cx(
        "grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-3 sm:grid-cols-[2.5rem_minmax(0,1fr)_7rem_4.5rem_7.5rem_3.5rem]",
        !open && "text-fg-muted",
      )}
    >
      <span className="rounded bg-accent-soft py-0.5 text-center text-[10px] font-semibold text-accent uppercase">
        {room.settings.language}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className={cx("truncate", open ? "font-medium" : "text-fg-muted")}>{title}</span>
        <span className="truncate text-xs text-fg-muted">{detail}</span>
      </span>
      <span className="hidden sm:block">
        <Faces faces={room.faces} size="xs" />
      </span>
      <span className="hidden text-sm text-fg-muted tabular-nums sm:block">
        {open
          ? `${String(room.players)}/${String(room.maxPlayers)}`
          : `${String(room.players)} ${room.players === 1 ? "player" : "players"}`}
      </span>
      <span className="hidden text-sm sm:block">
        <RoomStatus room={room} fetchedAt={fetchedAt} />
      </span>
      <span className="justify-self-end">
        {racing ? (
          room.code && (
            <Link
              href={`${invitePath(room.code)}?watch=1`}
              className="rounded-md border border-border px-3 py-1 text-sm font-medium hover:bg-surface-muted"
            >
              Watch
            </Link>
          )
        ) : room.code ? (
          <Link
            href={invitePath(room.code)}
            className="rounded-md border border-border px-3 py-1 text-sm font-medium hover:bg-surface-muted"
          >
            Join
          </Link>
        ) : (
          <span role="img" title="Link only" aria-label="Link only" className="text-fg-subtle">
            <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4">
              <rect x="4.5" y="9" width="11" height="8" rx="1.5" fill="currentColor" />
              <path
                d="M7 9V6.5a3 3 0 0 1 6 0V9"
                stroke="currentColor"
                strokeWidth="1.6"
                fill="none"
              />
            </svg>
          </span>
        )}
      </span>
    </li>
  );
}

/** The live search: time waited, the accepted speed range and who else is looking. */
function SearchStatus({
  status,
  pending,
  onCancel,
  onRaceNow,
}: {
  status: QueueStatus;
  pending: boolean;
  onCancel: () => void;
  onRaceNow: () => void;
}) {
  // Measured locally from when the search began (the server's timestamp is on its own clock).
  const [startedAt] = useState(() => Date.now());
  const [now, setNow] = useState(startedAt);
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => {
      clearInterval(timer);
    };
  }, []);
  return (
    <div className="flex flex-1 flex-col gap-2 text-sm" role="status" aria-live="polite">
      <p className="flex items-center gap-2 font-medium">
        <Spinner /> Searching… {formatElapsed(now - startedAt)}
      </p>
      <p className="text-fg-muted">
        {status.skill === null
          ? "Matching with anyone (not enough results yet to estimate your speed)."
          : status.rangeWpm === null
            ? `Your speed: ${String(status.skill)} wpm. Now matching with anyone.`
            : `Your speed: ${String(status.skill)} wpm. Opponents within ±${String(status.rangeWpm)} wpm.`}
      </p>
      <p className="text-fg-muted">
        {status.searching <= 1
          ? "Nobody else is searching right now."
          : `${String(status.searching)} searching now`}
      </p>
      {/* Alone in the queue for a while: a race now beats waiting for nobody. */}
      {status.searching <= 1 && now - startedAt >= RACE_NOW_AFTER_MS && (
        <p className="text-fg-muted">
          Keep waiting, or race opponents at your speed now (that race isn&apos;t rated).
        </p>
      )}
      <div className="mt-auto flex flex-wrap gap-2">
        <Button variant="secondary" className="flex-1" pending={pending} onClick={onCancel}>
          Cancel
        </Button>
        {status.searching <= 1 && now - startedAt >= RACE_NOW_AFTER_MS && (
          <Button className="flex-1" onClick={onRaceNow}>
            Race at your speed now
          </Button>
        )}
      </div>
    </div>
  );
}

/** Searching alone this long, the search offers an unrated race at your speed instead. */
const RACE_NOW_AFTER_MS = 15_000;

/**
 * The multiplayer lobby: Quick Join (the next public race in a language), Create room, the
 * rooms waiting for players, the races running now and how many were played. Ranked quick
 * match and joining by code sit below.
 */
export function RaceLobby() {
  const router = useRouter();
  const { user } = useAuth();
  const guest = useStartGuest();
  const isGuest = user?.isGuest === true;
  const [showOnline, setShowOnline] = useState(false);
  /** Signed out: the action waiting for the guest session to come online. */
  const [queued, setQueued] = useState<"quick" | "create" | "ghost" | null>(null);
  const { socket, status } = useRaceConnection();
  const actions = useMemo(() => raceActions(socket), [socket]);
  const [hovering, setHovering] = useState(false);
  const rooms = usePublicRooms(hovering);
  const stats = useRaceLiveStats();
  const matchmaking = useMatchmaking(socket);
  const search = matchmaking.state;
  const [language, setLanguage] = useState<LanguageCode>("en");
  const [creating, setCreating] = useState(false);
  const [choosingGhost, setChoosingGhost] = useState(false);
  const [chosenGhost, setChosenGhost] = useState("");
  const chooseGhost = useCallback((username: string) => {
    setChosenGhost(username);
    setChoosingGhost(true);
  }, []);
  const [filter, setFilter] = useState<LanguageCode | "all">("all");
  const [showRaces, setShowRaces] = useState(true);
  const [code, setCode] = useState("");
  const [pending, setPending] = useState<"quick" | "create" | "ghost" | null>(null);
  const [error, setError] = useState<string | null>(null);

  // A match was found: open the race (its countdown has already started).
  useEffect(() => {
    if (search.kind === "matched") router.push(invitePath(search.code));
  }, [search, router]);

  const enter = async (kind: "quick" | "create" | "ghost", open: () => Promise<RoomState>) => {
    setPending(kind);
    setError(null);
    try {
      router.push(invitePath((await open()).code));
    } catch (failure) {
      setError(raceErrorMessage(failure));
      setPending(null);
    }
  };

  const online = status === "online";
  const signedOut = status === "signed-out";
  // Nobody to match: a Quick Join race, whose opponents are built around the player's speed.
  const raceNow = () => {
    void (async () => {
      if (search.kind === "searching") await matchmaking.cancel();
      await enter("quick", () => actions.quick(language));
    })();
  };

  /** Signed out: become a guest first, then (once the socket is signed in) do it. */
  const asGuest = async (kind: "quick" | "create" | "ghost", rival?: string) => {
    setQueued(kind);
    setError(null);
    try {
      await guest.mutateAsync();
      await whenSocketSignedIn(socket);
    } catch (failure) {
      setQueued(null);
      setError(errorMessage(failure));
      return;
    }
    setQueued(null);
    if (kind === "create") setCreating(true);
    else if (kind === "ghost") void enter("ghost", () => actions.ghost(language, rival));
    else void enter("quick", () => actions.quick(language));
  };
  const searching = search.kind === "searching";
  const live = stats.data;
  const listed = (rooms.data ?? []).filter(
    (room) => filter === "all" || room.settings.language === filter,
  );
  // Rooms taking players, and (in their own list) races under way.
  const joinable = listed.filter((room) => room.progress === null);
  const racingRooms = listed.filter((room) => room.progress !== null);
  const openRooms: Record<string, number> = {};
  for (const room of rooms.data ?? []) {
    if (room.visibility === "PUBLIC") {
      openRooms[room.settings.language] = (openRooms[room.settings.language] ?? 0) + 1;
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-content flex-col gap-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-bold tracking-tight">Typing races</h1>
          <p className="text-sm text-fg-muted" aria-live="polite">
            Race other typists live, in {LANGUAGE_COUNT} languages
            {live && (
              <>
                {" "}
                ·{" "}
                <button
                  type="button"
                  aria-expanded={showOnline}
                  onClick={() => {
                    setShowOnline((current) => !current);
                  }}
                  className="underline decoration-dotted underline-offset-4 hover:text-fg"
                >
                  <span className="font-semibold text-fg">{live.online}</span> online
                </button>
              </>
            )}
          </p>
        </div>
        {/* Phones: Quick Join (the main action) on its own row first, the rest below. */}
        <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
          <Button
            variant="ghost"
            disabled={(!online && !signedOut) || searching}
            pending={queued === "create"}
            onClick={() => {
              if (signedOut) void asGuest("create");
              else setCreating(true);
            }}
          >
            Create room
          </Button>
          <Button
            variant="ghost"
            disabled={(!online && !signedOut) || searching}
            pending={pending === "ghost" || queued === "ghost"}
            title="Race your own best run, or another player's, any time"
            onClick={() => {
              setError(null);
              chooseGhost("");
            }}
          >
            <span aria-hidden="true" className="me-1.5">
              👻
            </span>
            Race a ghost
          </Button>
          <div className="order-first w-full sm:order-none sm:w-auto">
            <QuickJoinButton
              language={language}
              onLanguage={setLanguage}
              waiting={live?.waitingByLanguage ?? {}}
              disabled={(!online && !signedOut) || searching}
              pending={pending === "quick" || queued === "quick"}
              onJoin={() => {
                if (signedOut) void asGuest("quick");
                else void enter("quick", () => actions.quick(language));
              }}
            />
          </div>
        </div>
      </header>

      {/* Drawn from the first paint for a visitor who wasn't signed in last time, so that
          it doesn't push the page down when the connection answers. */}
      {(signedOut || (status === "connecting" && !user)) && (
        <div className={signedOut ? undefined : "tl-when-signed-out"}>
          <Alert tone="info">
            Race right away as a guest (Quick Join or Create room give you a name), or{" "}
            <Link href="/login?next=%2Frace" className="underline">
              sign in
            </Link>{" "}
            to keep your results and play ranked.
          </Alert>
        </div>
      )}
      {isGuest && (
        <Alert tone="info">
          You&apos;re racing as a guest, {user.displayName}.{" "}
          <Link href="/signup?next=%2Frace" className="underline">
            Create a free account
          </Link>{" "}
          to keep your races and play ranked matches.
        </Alert>
      )}
      <ServerUpdateNotice />
      <InviteNotices socket={socket} />
      {error && !choosingGhost && <Alert tone="error">{error}</Alert>}
      <div className="grid gap-3 lg:grid-cols-2">
        <DailyRaceCard language={language} />
        <DailyRaceCard language={language} kind="weekly" />
      </div>

      {showOnline ? (
        <div className="border-b border-border pb-4">
          <OnlinePlayers />
        </div>
      ) : (
        live &&
        live.faces.length > 0 && (
          <div className="border-b border-border pb-6">
            <Faces faces={live.faces} />
          </div>
        )
      )}

      <section aria-labelledby="join-now" className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-baseline gap-3">
            <h2 id="join-now" className="font-semibold whitespace-nowrap">
              Join now
            </h2>
            <span
              aria-live="polite"
              className={cx(
                // Pointer-only hint: hidden on phones, where it squeezed the heading.
                "hidden text-xs text-fg-subtle transition-opacity sm:inline",
                hovering ? "opacity-100" : "opacity-0",
              )}
            >
              Updates paused while your pointer is on the list
            </span>
          </span>
          <Select
            aria-label="Filter rooms by language"
            value={filter}
            className="h-8 border-transparent bg-transparent text-xs text-fg-muted"
            options={[
              { value: "all" as const, label: "All languages" },
              ...LANGUAGE_CODES.map((language) => ({
                value: language,
                label: LANGUAGES[language].name,
              })),
            ]}
            onChange={setFilter}
          />
        </div>
        {rooms.isPending ? (
          // As tall as the "no open rooms" line.
          <div className="flex min-h-[3.4rem] items-center border-y border-border">
            <Spinner />
          </div>
        ) : rooms.error ? (
          <Alert tone="error">{errorMessage(rooms.error)}</Alert>
        ) : joinable.length === 0 ? (
          <p className="border-y border-border py-4 text-sm text-fg-muted">
            No open rooms right now.{" "}
            <button
              type="button"
              className="text-accent underline"
              disabled={(!online && !signedOut) || searching}
              onClick={() => {
                if (signedOut) void asGuest("create");
                else setCreating(true);
              }}
            >
              Create one
            </button>
            .
          </p>
        ) : (
          <ul
            className="divide-y divide-border border-y border-border"
            onPointerEnter={() => {
              setHovering(true);
            }}
            onPointerLeave={() => {
              setHovering(false);
            }}
          >
            {joinable.map((room, index) => (
              <RoomRow
                key={room.code ?? `private-${String(index)}`}
                room={room}
                fetchedAt={rooms.dataUpdatedAt}
              />
            ))}
          </ul>
        )}

        {racingRooms.length > 0 && (
          <div className="flex flex-col border-b border-border pt-4 text-sm">
            <div className="flex items-center justify-between gap-3 pb-2 text-xs text-fg-muted">
              <span className="flex items-center gap-2.5">
                <span className="relative flex size-2" aria-hidden="true">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-success/60" />
                  <span className="relative inline-flex size-2 rounded-full bg-success" />
                </span>
                <span>
                  Racing now · {live?.racing.races ?? racingRooms.length}{" "}
                  {(live?.racing.races ?? racingRooms.length) === 1 ? "race" : "races"} ·{" "}
                  {live?.racing.players ?? 0}{" "}
                  {(live?.racing.players ?? 0) === 1 ? "player" : "players"}
                </span>
                <Faces faces={racingRooms.flatMap((room) => room.faces).slice(0, 8)} size="xs" />
              </span>
              <button
                type="button"
                aria-expanded={showRaces}
                onClick={() => {
                  setShowRaces((current) => !current);
                }}
                className="rounded px-1.5 py-0.5 hover:bg-surface-muted hover:text-fg"
              >
                {showRaces ? "hide ▴" : "show ▾"}
              </button>
            </div>
            {showRaces && (
              <ul className="divide-y divide-border border-t border-border">
                {racingRooms.map((room, index) => (
                  <RoomRow
                    key={`racing-${String(index)}`}
                    room={room}
                    fetchedAt={rooms.dataUpdatedAt}
                  />
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      <RacesPlayed />

      <div className="grid gap-4 border-t border-border pt-8 md:grid-cols-2">
        <section className="cp-card flex flex-col gap-3 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="cp-title flex items-center gap-2 text-lg">
              <span aria-hidden="true">⚔️</span> Ranked quick match
            </h2>
            <SeasonLine />
          </div>
          {searching ? (
            <SearchStatus
              status={search.status}
              pending={matchmaking.pending}
              onCancel={() => {
                void matchmaking.cancel();
              }}
              onRaceNow={raceNow}
            />
          ) : (
            <>
              <p className="text-sm text-fg-muted">
                Race people of your speed for a rating that moves with every result. You&apos;re
                matched within ±10 wpm at first, wider the longer you wait, and with anyone after 30
                seconds. If nobody&apos;s searching, you can race opponents at your speed instead
                (not rated).
              </p>
              {search.kind === "ended" && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <span className="text-warning">{search.message}</span>
                  {online && !isGuest && (
                    <button
                      type="button"
                      className="font-medium text-accent hover:underline"
                      onClick={raceNow}
                    >
                      Race at your speed now
                    </button>
                  )}
                </div>
              )}
              {isGuest || signedOut ? (
                <Link href="/signup?next=%2Frace" className="cp-button-ghost mt-auto">
                  Create a free account to play ranked
                </Link>
              ) : (
                <Button
                  className="mt-auto h-11 rounded-xl"
                  disabled={!online || search.kind === "matched"}
                  pending={matchmaking.pending || search.kind === "matched"}
                  onClick={() => {
                    void matchmaking.search();
                  }}
                >
                  Find opponents
                </Button>
              )}
            </>
          )}
        </section>

        <form
          className="cp-card flex flex-col gap-3 p-5 sm:p-6"
          onSubmit={(event) => {
            event.preventDefault();
            const trimmed = code.trim().toUpperCase();
            if (trimmed) router.push(invitePath(trimmed));
          }}
        >
          <h2 className="cp-title flex items-center gap-2 text-lg">
            <span aria-hidden="true">🔑</span> Join with a code
          </h2>
          <input
            aria-label="Room code"
            value={code}
            maxLength={6}
            autoComplete="off"
            placeholder="ABC123"
            className="h-11 rounded-xl border border-border bg-surface px-3 text-center font-mono text-lg tracking-[0.35em] uppercase focus:border-accent focus:outline-none"
            onChange={(event) => {
              setCode(event.target.value);
            }}
          />
          <Button
            type="submit"
            variant="secondary"
            className="h-11 rounded-xl"
            disabled={code.trim().length !== 6}
          >
            Join room
          </Button>
          <div className="mt-auto flex flex-wrap gap-2 pt-1">
            {online && (
              <Link href="/race/history" className="cp-button-ghost cp-button-sm">
                Your race history
              </Link>
            )}
            <Link href="/competitions" className="cp-button-ghost cp-button-sm">
              Typing competitions <span aria-hidden="true">→</span>
            </Link>
          </div>
        </form>
      </div>

      <Suspense>
        <GhostFromLink onChoose={chooseGhost} />
      </Suspense>
      {choosingGhost && (
        <GhostDialog
          language={language}
          onLanguage={setLanguage}
          initialUsername={chosenGhost}
          pending={pending === "ghost" || queued === "ghost"}
          error={error}
          onClose={() => {
            setChoosingGhost(false);
            setError(null);
          }}
          onRace={(rival) => {
            if (signedOut) void asGuest("ghost", rival);
            else if (online) void enter("ghost", () => actions.ghost(language, rival));
            else setError("Still connecting. Try again in a moment.");
          }}
        />
      )}
      {creating && (
        <CreateRoomDialog
          language={language}
          openRooms={openRooms}
          hostName={user?.displayName ?? user?.username ?? "you"}
          pending={pending === "create"}
          onClose={() => {
            setCreating(false);
          }}
          onCreate={(request) => {
            void enter("create", () => actions.create(request));
          }}
        />
      )}
    </div>
  );
}

/** "Season 4 · 20 days left", and your division once you've raced ranked this season. */
function SeasonLine() {
  const season = useRaceSeason().data;
  // Days are coarse: the time the lobby opened is close enough.
  const [openedAt] = useState(() => Date.now());
  if (!season) return null;
  const days = Math.max(0, Math.ceil((Date.parse(season.endsAt) - openedAt) / 86_400_000));
  return (
    <span className="flex items-center gap-2 text-xs text-fg-muted">
      <span>
        {season.name} · {days === 1 ? "last day" : `${String(days)} days left`}
      </span>
      {season.rating !== null && <DivisionBadge rating={season.rating} />}
    </span>
  );
}
