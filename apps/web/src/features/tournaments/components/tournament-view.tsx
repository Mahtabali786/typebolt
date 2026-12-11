"use client";

import type { TournamentMatch, TournamentSummary } from "@typinglab/shared";
import Link from "next/link";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/features/auth/api";
import { errorMessage } from "@/lib/api-client";
import { cx } from "@/lib/cx";

import { useTournament, useTournamentEntry } from "../api";
import { startsIn, startTime } from "../lib/time";
import { TournamentMatchNotice } from "./tournament-match-notice";

function roundName(index: number, total: number): string {
  const left = total - index;
  if (left === 1) return "Final";
  if (left === 2) return "Semi-finals";
  if (left === 3) return "Quarter-finals";
  return `Round ${String(index + 1)}`;
}

function MatchCard({ match, me }: { match: TournamentMatch; me: string | undefined }) {
  const bye = match.players.length === 1;
  const live = match.winner === null && match.code !== null;
  return (
    <li
      className={cx(
        "flex flex-col rounded-lg border bg-surface text-sm",
        live ? "border-accent/60" : "border-border",
      )}
    >
      {match.players.map((player) => {
        const won = match.winner === player.username;
        const lost = match.winner !== null && !won;
        return (
          <span
            key={player.username}
            className={cx(
              "flex items-center justify-between gap-2 px-3 py-1.5 [&+&]:border-t [&+&]:border-border",
              lost && "text-fg-subtle line-through decoration-fg-subtle/40",
              won && "font-semibold",
            )}
          >
            <span className="flex min-w-0 items-center gap-2">
              <span className="w-4 text-end text-xs text-fg-subtle tabular-nums">
                {player.seed ?? ""}
              </span>
              <span className={cx("truncate", player.username === me && "text-accent")}>
                {player.displayName}
              </span>
            </span>
            {won && <span aria-label="Went through">✓</span>}
          </span>
        );
      })}
      {bye && <span className="px-3 py-1.5 text-xs text-fg-subtle">Bye: straight through</span>}
      {live && match.code && (
        <Link
          href={`/race/${match.code}?watch=1`}
          className="flex items-center gap-1.5 border-t border-accent/30 px-3 py-1 text-xs font-medium text-accent hover:underline"
        >
          <span className="size-1.5 animate-pulse rounded-full bg-accent" aria-hidden="true" />
          Racing now · watch
        </Link>
      )}
    </li>
  );
}

function Bracket({ data, me }: { data: TournamentSummary; me: string | undefined }) {
  return (
    <div className="overflow-x-auto pb-2">
      <ol className="flex min-w-max gap-6">
        {data.rounds.map((round, index) => (
          <li key={index} className="flex w-56 flex-col gap-3">
            <h3 className="text-xs font-semibold tracking-wide text-fg-muted uppercase">
              {roundName(
                index,
                Math.max(
                  data.rounds.length,
                  Math.ceil(Math.log2(Math.max(2, data.registered.length))),
                ),
              )}
            </h3>
            <ul className="flex flex-1 flex-col justify-around gap-3">
              {round.map((match, matchIndex) => (
                <MatchCard key={matchIndex} match={match} me={me} />
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** The weekly tournament: entry before it starts, then the live bracket. */
export function TournamentView({ slug }: { slug: string }) {
  const { user } = useAuth();
  const { data, error, isPending } = useTournament(slug);
  const entry = useTournamentEntry(slug);
  if (isPending) return <Spinner />;
  if (error) return <Alert tone="error">{errorMessage(error)}</Alert>;
  const me = user?.username;
  const open = data.status === "REGISTRATION";
  const full = data.registered.length >= data.maxPlayers;
  const myMatch = data.rounds
    .at(-1)
    ?.find((match) => match.players.some((player) => player.username === me));
  return (
    <div className="flex flex-col gap-8">
      <TournamentMatchNotice />
      <Link href="/race" className="text-sm text-fg-muted hover:text-fg">
        ← Race lobby
      </Link>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold tracking-wide text-accent uppercase">
            {data.status === "IN_PROGRESS"
              ? "Live now"
              : data.status === "COMPLETED"
                ? "Finished"
                : data.status === "CANCELLED"
                  ? "Cancelled"
                  : `Starts ${startsIn(data.startsAt)}`}
          </span>
          <h1 className="text-3xl font-bold tracking-tight">{data.name}</h1>
          <p className="text-sm text-fg-muted">
            {startTime(data.startsAt)} · one-on-one races of 30 words · the winner goes through ·{" "}
            {data.registered.length}/{data.maxPlayers} typists
          </p>
        </div>
        {open && (
          <div className="flex flex-col items-end gap-1">
            {user && !user.isGuest ? (
              <Button
                variant={data.joined ? "secondary" : "primary"}
                pending={entry.isPending}
                disabled={!data.joined && full}
                onClick={() => {
                  entry.mutate(!data.joined);
                }}
              >
                {data.joined ? "Withdraw" : full ? "Full" : "Enter the tournament"}
              </Button>
            ) : (
              <Link
                href={`/login?next=${encodeURIComponent(`/tournaments/${slug}`)}`}
                className="rounded-md bg-accent px-4 py-2 text-sm font-semibold text-accent-fg"
              >
                Sign in to enter
              </Link>
            )}
            {entry.error && <span className="text-xs text-error">{errorMessage(entry.error)}</span>}
          </div>
        )}
      </header>

      {open && data.joined && (
        <Alert tone="info">
          You&apos;re in. Be on this page (or the race lobby) at the start: players who aren&apos;t
          online then are left out, and your races open by themselves.
        </Alert>
      )}
      {data.status === "IN_PROGRESS" && myMatch?.winner === null && myMatch.code && (
        <Alert tone="info">
          Your match is on.{" "}
          <Link href={`/race/${myMatch.code}`} className="font-semibold underline">
            Go to your race
          </Link>
        </Alert>
      )}
      {data.nextRoundAt && (
        <p className="text-sm text-fg-muted" role="status">
          Next round {startsIn(data.nextRoundAt)}.
        </p>
      )}
      {data.champion && (
        <div className="flex items-center gap-3 rounded-(--radius-card) border border-accent/50 bg-accent-soft/60 px-5 py-4">
          <span className="text-3xl" aria-hidden="true">
            🏆
          </span>
          <span>
            <span className="block text-xs font-semibold tracking-wide text-accent uppercase">
              Champion
            </span>
            <span className="text-lg font-bold">{data.champion.displayName}</span>
          </span>
        </div>
      )}

      {data.rounds.length > 0 ? (
        <section aria-label="Bracket" className="flex flex-col gap-3">
          <h2 className="font-semibold">Bracket</h2>
          <Bracket data={data} me={me} />
        </section>
      ) : (
        <section aria-label="Entrants" className="flex flex-col gap-3">
          <h2 className="font-semibold">Entrants</h2>
          {data.registered.length === 0 ? (
            <p className="text-sm text-fg-muted">Nobody yet. Be the first.</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {data.registered.map((player) => (
                <li
                  key={player.username}
                  className={cx(
                    "rounded-full border border-border px-3 py-1 text-sm",
                    player.username === me && "border-accent text-accent",
                  )}
                >
                  {player.displayName}
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-fg-muted">
            Seeds are set by ranked rating at the start; the best seeds get byes when the field
            isn&apos;t full.
          </p>
        </section>
      )}
    </div>
  );
}
