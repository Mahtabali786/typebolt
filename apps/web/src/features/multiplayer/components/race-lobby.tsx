"use client";

import {
  LANGUAGE_CODES,
  LANGUAGES,
  RACE_LIMITS,
  type CreateRoomRequest,
  type LanguageCode,
  type PublicRoomSummary,
  type QueueStatus,
  type RaceSettings,
  type RoomState,
} from "@typinglab/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { errorMessage } from "@/lib/api-client";

import { usePublicRooms, useRaceLiveStats } from "../api";
import { useMatchmaking } from "../hooks/use-matchmaking";
import { useRaceConnection } from "../hooks/use-race-connection";
import { formatElapsed, invitePath, raceErrorMessage } from "../lib/race";
import { raceActions } from "../lib/race-actions";

const LANGUAGE_OPTIONS = LANGUAGE_CODES.map((code) => ({
  value: code,
  label: LANGUAGES[code].name,
}));
const SIZE_OPTIONS = Array.from(
  { length: RACE_LIMITS.maxPlayers - RACE_LIMITS.minPlayers + 1 },
  (_, index) => String(RACE_LIMITS.minPlayers + index),
).map((value) => ({ value, label: value }));
const WORD_OPTIONS = ["30", "50", "75", "100"].map((value) => ({
  value,
  label: `${value} words`,
}));
const TIME_OPTIONS = [
  { value: "60", label: "1 min" },
  { value: "120", label: "2 min" },
  { value: "180", label: "3 min" },
  { value: "300", label: "5 min" },
];
const VISIBILITY_OPTIONS: readonly { value: "PUBLIC" | "PRIVATE"; label: string }[] = [
  { value: "PUBLIC", label: "Public · listed in the lobby" },
  { value: "PRIVATE", label: "Link only · friends with the link" },
];

interface CreateForm {
  language: LanguageCode;
  maxPlayers: string;
  visibility: "PUBLIC" | "PRIVATE";
  text: RaceSettings["text"];
  wordCount: string;
  timeLimitSeconds: string;
}

/** Create a room: its language, size, who can join and the text. */
function CreateRoomPanel({
  language,
  pending,
  onCancel,
  onCreate,
}: {
  language: LanguageCode;
  pending: boolean;
  onCancel: () => void;
  onCreate: (request: CreateRoomRequest) => void;
}) {
  const [form, setForm] = useState<CreateForm>({
    language,
    maxPlayers: "10",
    visibility: "PRIVATE",
    text: "words",
    wordCount: "75",
    timeLimitSeconds: "180",
  });
  const set =
    <K extends keyof CreateForm>(key: K) =>
    (value: CreateForm[K]) => {
      setForm((current) => ({ ...current, [key]: value }));
    };
  const field = "flex flex-col gap-1 text-xs text-fg-muted";
  return (
    <form
      aria-label="Create room"
      className="flex flex-col gap-4 rounded-(--radius-card) border border-accent/40 bg-surface p-5"
      onSubmit={(event) => {
        event.preventDefault();
        onCreate({
          visibility: form.visibility,
          maxPlayers: Number(form.maxPlayers),
          settings: {
            language: form.language,
            text: form.text,
            wordCount: Number(form.wordCount),
            timeLimitSeconds: Number(form.timeLimitSeconds),
          },
        });
      }}
    >
      <h2 className="font-semibold">Create room</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className={field}>
          Language
          <Select value={form.language} options={LANGUAGE_OPTIONS} onChange={set("language")} />
        </label>
        <label className={field}>
          Room size
          <Select value={form.maxPlayers} options={SIZE_OPTIONS} onChange={set("maxPlayers")} />
        </label>
        <label className={field}>
          Who can join
          <Select
            value={form.visibility}
            options={VISIBILITY_OPTIONS}
            onChange={set("visibility")}
          />
        </label>
        <label className={field}>
          Text
          <Select
            value={form.text}
            options={[
              { value: "words", label: "Common words" },
              { value: "passage", label: "Prose passage" },
            ]}
            onChange={set("text")}
          />
        </label>
        <label className={field}>
          Length
          <Select
            value={form.wordCount}
            options={WORD_OPTIONS}
            disabled={form.text === "passage"}
            onChange={set("wordCount")}
          />
        </label>
        <label className={field}>
          Time limit
          <Select
            value={form.timeLimitSeconds}
            options={TIME_OPTIONS}
            onChange={set("timeLimitSeconds")}
          />
        </label>
      </div>
      <p className="text-sm text-fg-muted">
        {form.visibility === "PUBLIC"
          ? `Listed in the lobby for anyone. It starts by itself ${String(AUTO_START_SECONDS)} s after the 2nd player joins.`
          : "Only people with the link can join. You start the race as soon as 2 players are in."}
      </p>
      <div className="flex gap-3">
        <Button type="submit" pending={pending}>
          Create room
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

const AUTO_START_SECONDS = RACE_LIMITS.publicAutoStartMs / 1000;

/** "Starting in 8 s" counted down locally from the list's last refresh. */
function RoomStatus({ room, fetchedAt }: { room: PublicRoomSummary; fetchedAt: number }) {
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
  if (room.startsInMs === null) return <span className="text-fg-muted">Waiting for players</span>;
  const left = Math.max(0, Math.ceil((room.startsInMs - Math.max(0, now - fetchedAt)) / 1000));
  return (
    <span className="font-medium text-success">
      {left > 0 ? `Starting in ${String(left)} s` : "Starting"}
    </span>
  );
}

/** The live search: time waited, the accepted speed range and who else is looking. */
function SearchStatus({
  status,
  pending,
  onCancel,
}: {
  status: QueueStatus;
  pending: boolean;
  onCancel: () => void;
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
      <p className="text-fg-muted">{status.searching} searching now</p>
      <Button variant="secondary" className="mt-auto" pending={pending} onClick={onCancel}>
        Cancel
      </Button>
    </div>
  );
}

/**
 * The race lobby: Quick Join (the next public race in a language), skill-based quick match,
 * room creation with a code or a public listing, and the rooms open right now.
 */
export function RaceLobby() {
  const router = useRouter();
  const { socket, status } = useRaceConnection();
  const actions = useMemo(() => raceActions(socket), [socket]);
  const rooms = usePublicRooms();
  const stats = useRaceLiveStats();
  const matchmaking = useMatchmaking(socket);
  const search = matchmaking.state;
  const [language, setLanguage] = useState<LanguageCode>("en");
  const [creating, setCreating] = useState(false);
  const [filter, setFilter] = useState<LanguageCode | "all">("all");

  // A match was found: open the race (its countdown has already started).
  useEffect(() => {
    if (search.kind === "matched") router.push(invitePath(search.code));
  }, [search, router]);
  const [code, setCode] = useState("");
  const [pending, setPending] = useState<"quick" | "create" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const enter = async (kind: "quick" | "create", open: () => Promise<RoomState>) => {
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
  const searching = search.kind === "searching";
  const listed = (rooms.data ?? []).filter(
    (room) => filter === "all" || room.settings.language === filter,
  );
  return (
    <div className="flex flex-col gap-10">
      {status === "signed-out" && (
        <Alert tone="info">
          <Link href="/login?next=%2Frace" className="underline">
            Sign in
          </Link>{" "}
          to race other typists.
        </Alert>
      )}
      {error && <Alert tone="error">{error}</Alert>}

      <section className="flex flex-col gap-4 rounded-(--radius-card) border border-border bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <p className="text-sm text-fg-muted" aria-live="polite">
            {stats.data ? (
              <>
                <span className="me-1 inline-block size-2 rounded-full bg-success" />
                <span className="font-semibold text-fg">{stats.data.online}</span> online ·{" "}
                <span className="font-semibold text-fg">{stats.data.racing.players}</span> racing in{" "}
                {stats.data.racing.races} {stats.data.racing.races === 1 ? "race" : "races"}
              </>
            ) : (
              "Race other typists live"
            )}
          </p>
          <p className="text-sm text-fg-muted">
            Quick Join puts you in the next public race: {RACE_LIMITS.publicRoomSize} seats, 75
            common words, and it starts {AUTO_START_SECONDS} s after the 2nd player joins.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label="Quick Join language"
            value={language}
            options={LANGUAGE_OPTIONS}
            onChange={setLanguage}
          />
          <Button
            disabled={!online || searching}
            pending={pending === "quick"}
            onClick={() => {
              void enter("quick", () => actions.quick(language));
            }}
          >
            Quick Join
          </Button>
          <Button
            variant="secondary"
            disabled={!online || searching}
            onClick={() => {
              setCreating((open) => !open);
            }}
          >
            Create room
          </Button>
        </div>
      </section>

      {creating && (
        <CreateRoomPanel
          language={language}
          pending={pending === "create"}
          onCancel={() => {
            setCreating(false);
          }}
          onCreate={(request) => {
            void enter("create", () => actions.create(request));
          }}
        />
      )}

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Join now</h2>
          <Select
            aria-label="Filter rooms by language"
            value={filter}
            options={[{ value: "all" as const, label: "All languages" }, ...LANGUAGE_OPTIONS]}
            onChange={setFilter}
          />
        </div>
        {rooms.isPending ? (
          <Spinner />
        ) : rooms.error ? (
          <Alert tone="error">{errorMessage(rooms.error)}</Alert>
        ) : listed.length === 0 ? (
          <p className="text-sm text-fg-muted">
            No open rooms right now. Quick Join opens one for the next player to find.
          </p>
        ) : (
          <ul className="divide-y divide-border rounded-(--radius-card) border border-border bg-surface">
            {listed.map((room) => (
              <li
                key={room.code}
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3"
              >
                <div className="flex min-w-0 flex-col text-sm">
                  <span className="truncate font-medium">{room.host}&apos;s room</span>
                  <span className="text-xs text-fg-muted">
                    {LANGUAGES[room.settings.language].name} ·{" "}
                    {room.settings.text === "words"
                      ? `${String(room.settings.wordCount)} words`
                      : "Prose passage"}
                  </span>
                </div>
                <div className="flex items-center gap-4 text-sm">
                  <RoomStatus room={room} fetchedAt={rooms.dataUpdatedAt} />
                  <span className="text-fg-muted tabular-nums">
                    {room.players}/{room.maxPlayers}
                  </span>
                  <Link
                    href={invitePath(room.code)}
                    className="font-medium text-accent hover:underline"
                  >
                    Join
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
        {stats.data && stats.data.racing.races > 0 && (
          <p className="text-xs text-fg-muted">
            Racing now · {stats.data.racing.races}{" "}
            {stats.data.racing.races === 1 ? "race" : "races"} · {stats.data.racing.players}{" "}
            {stats.data.racing.players === 1 ? "player" : "players"}
          </p>
        )}
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="flex flex-col gap-3 rounded-(--radius-card) border border-border bg-surface p-5">
          <h2 className="font-semibold">Quick match</h2>
          {searching ? (
            <SearchStatus
              status={search.status}
              pending={matchmaking.pending}
              onCancel={() => {
                void matchmaking.cancel();
              }}
            />
          ) : (
            <>
              <p className="text-sm text-fg-muted">
                Ranked: race up to {RACE_LIMITS.matchSize} opponents of a similar speed. The race
                starts as soon as a match is found.
              </p>
              {search.kind === "ended" && <p className="text-sm text-warning">{search.message}</p>}
              <Button
                className="mt-auto"
                variant="secondary"
                disabled={!online || search.kind === "matched"}
                pending={matchmaking.pending || search.kind === "matched"}
                onClick={() => {
                  void matchmaking.search();
                }}
              >
                Find opponents
              </Button>
            </>
          )}
        </section>

        <form
          className="flex flex-col gap-3 rounded-(--radius-card) border border-border bg-surface p-5"
          onSubmit={(event) => {
            event.preventDefault();
            const trimmed = code.trim().toUpperCase();
            if (trimmed) router.push(invitePath(trimmed));
          }}
        >
          <h2 className="font-semibold">Join with a code</h2>
          <TextField
            label="Room code"
            value={code}
            maxLength={6}
            autoComplete="off"
            className="font-mono tracking-widest uppercase"
            onChange={(event) => {
              setCode(event.target.value);
            }}
          />
          <Button type="submit" variant="secondary" disabled={code.trim().length !== 6}>
            Join
          </Button>
        </form>
      </div>

      {online && (
        <Link href="/race/history" className="text-sm text-accent hover:underline">
          Your race history
        </Link>
      )}
    </div>
  );
}
