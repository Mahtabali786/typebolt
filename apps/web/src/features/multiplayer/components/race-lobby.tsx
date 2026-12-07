"use client";

import type { QueueStatus, RaceSettings, RoomState } from "@typinglab/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { errorMessage } from "@/lib/api-client";

import { usePublicRooms } from "../api";
import { useMatchmaking } from "../hooks/use-matchmaking";
import { useRaceConnection } from "../hooks/use-race-connection";
import { formatElapsed, invitePath, raceErrorMessage } from "../lib/race";
import { raceActions } from "../lib/race-actions";

const PRIVATE_DEFAULTS: { maxPlayers: number; settings: Partial<RaceSettings> } = {
  maxPlayers: 5,
  settings: { text: "words", wordCount: 30, timeLimitSeconds: 120 },
};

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

/** Quick match, private rooms with invitation codes, and the list of open public rooms. */
export function RaceLobby() {
  const router = useRouter();
  const { socket, status } = useRaceConnection();
  const actions = useMemo(() => raceActions(socket), [socket]);
  const rooms = usePublicRooms();
  const matchmaking = useMatchmaking(socket);
  const search = matchmaking.state;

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

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <section className="flex flex-col gap-3 rounded-(--radius-card) border border-accent/40 bg-surface p-5">
          <h2 className="font-semibold">Quick match</h2>
          {search.kind === "searching" ? (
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
                Race opponents of a similar speed. The race starts as soon as a match is found.
              </p>
              {search.kind === "ended" && <p className="text-sm text-warning">{search.message}</p>}
              <Button
                className="mt-auto"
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

        <section className="flex flex-col gap-3 rounded-(--radius-card) border border-border bg-surface p-5">
          <h2 className="font-semibold">Public room</h2>
          <p className="text-sm text-fg-muted">
            Join an open public room, or open one for others to join. It starts when everyone is
            ready.
          </p>
          <Button
            className="mt-auto"
            variant="secondary"
            disabled={!online || search.kind === "searching"}
            pending={pending === "quick"}
            onClick={() => {
              void enter("quick", () => actions.quick("en"));
            }}
          >
            Join a public room
          </Button>
        </section>

        <section className="flex flex-col gap-3 rounded-(--radius-card) border border-border bg-surface p-5">
          <h2 className="font-semibold">Private room</h2>
          <p className="text-sm text-fg-muted">
            Race friends with an invitation link. You choose the text and start the race.
          </p>
          <Button
            className="mt-auto"
            variant="secondary"
            disabled={!online || search.kind === "searching"}
            pending={pending === "create"}
            onClick={() => {
              void enter("create", () =>
                actions.create({ visibility: "PRIVATE", ...PRIVATE_DEFAULTS }),
              );
            }}
          >
            Create a room
          </Button>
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

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Open public rooms</h2>
          {online && (
            <Link href="/race/history" className="text-sm text-accent hover:underline">
              Your race history
            </Link>
          )}
        </div>
        {rooms.isPending ? (
          <Spinner />
        ) : rooms.error ? (
          <Alert tone="error">{errorMessage(rooms.error)}</Alert>
        ) : rooms.data.length === 0 ? (
          <p className="text-sm text-fg-muted">No open rooms right now. Start a quick race.</p>
        ) : (
          <ul className="divide-y divide-border rounded-(--radius-card) border border-border bg-surface">
            {rooms.data.map((room) => (
              <li key={room.code} className="flex items-center justify-between gap-4 px-4 py-3">
                <div className="text-sm">
                  <span className="font-medium">{room.host}&apos;s room</span>
                  <span className="ms-3 text-fg-muted">
                    {room.settings.text === "words"
                      ? `${String(room.settings.wordCount)} words`
                      : "Prose passage"}{" "}
                    · {room.players}/{room.maxPlayers} players
                  </span>
                </div>
                <Link
                  href={invitePath(room.code)}
                  className="text-sm font-medium text-accent hover:underline"
                >
                  Join
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
