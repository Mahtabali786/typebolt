"use client";

import {
  CONTEST_STANDINGS_MAX,
  CONTEST_TEST_SECONDS,
  LANGUAGES,
  type ContestDetail,
  type ContestSession,
  type ContestStanding,
} from "@typinglab/shared";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/features/auth/api";
import { IssuedTestRunner } from "@/features/typing/components/issued-test-runner";
import { ApiError, errorMessage } from "@/lib/api-client";
import { cx } from "@/lib/cx";

import { useContest, useRefreshContests, useStartContest } from "../api";
import { countdown, durationLabel, shortSpan } from "../lib/format";

/** The current time, ticking every second while `active`. */
function useClock(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => {
      clearInterval(timer);
    };
  }, [active]);
  return now;
}

function titleOf(contest: ContestDetail): string {
  return contest.name ?? `${LANGUAGES[contest.language].name} competition`;
}

function CopyLink({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="secondary"
      className="h-8 px-2.5 text-xs"
      onClick={() => {
        void navigator.clipboard
          .writeText(`${window.location.origin}/competitions/${code}`)
          .then(() => {
            setCopied(true);
            window.setTimeout(() => {
              setCopied(false);
            }, 2000);
          });
      }}
    >
      {copied ? "Link copied" : "Copy link"}
    </Button>
  );
}

const MEDALS = ["bg-[#e8b923]", "bg-[#a7b0ba]", "bg-[#c47f45]"];

function RankBadge({ rank }: { rank: number }) {
  const medal = MEDALS[rank - 1];
  return (
    <span
      className={cx(
        "inline-flex size-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
        medal ? `${medal} text-black/75` : "text-fg-muted",
      )}
    >
      {rank}
    </span>
  );
}

function StandingRow({ row, mine, now }: { row: ContestStanding; mine: boolean; now: number }) {
  return (
    <tr className={cx(mine && "bg-accent-soft/70")}>
      <td className="px-2 py-2">
        <RankBadge rank={row.rank} />
      </td>
      <td className="px-2 py-2">
        <Link href={`/u/${row.player.username}`} className="flex min-w-0 items-center gap-2">
          <Avatar name={row.player.displayName} url={row.player.avatarUrl} size="xs" />
          <span className="truncate font-medium hover:underline">{row.player.displayName}</span>
          {mine && <span className="text-xs text-accent">you</span>}
        </Link>
      </td>
      <td className="px-2 py-2 text-end font-semibold tabular-nums">{Math.round(row.wpm)}</td>
      <td className="px-2 py-2 text-end tabular-nums">{row.accuracy.toFixed(1)}%</td>
      <td className="hidden px-2 py-2 text-end tabular-nums md:table-cell">
        <span className="text-success">{row.correctChars}</span>
        <span className="text-fg-subtle"> | </span>
        <span className="text-error">{row.incorrectChars}</span>
      </td>
      <td className="hidden px-2 py-2 text-end tabular-nums md:table-cell">
        <span className="text-success">{row.correctWords}</span>
        <span className="text-fg-subtle"> | </span>
        <span className="text-error">{row.wrongWords}</span>
      </td>
      <td className="px-2 py-2 text-end text-fg-muted tabular-nums">{row.attempts}</td>
      <td className="hidden px-2 py-2 text-end text-fg-muted tabular-nums sm:table-cell">
        {shortSpan(now - Date.parse(row.bestAt))} ago
      </td>
    </tr>
  );
}

function Standings({ contest, now }: { contest: ContestDetail; now: number }) {
  const you = contest.you;
  // Matched by player, not rank: with ties a rank can belong to someone else, and your row
  // would then show twice (in the table and again after it).
  const listed =
    you !== null && contest.standings.some((row) => row.player.username === you.player.username);
  if (contest.standings.length === 0) {
    return (
      <p className="border-y border-border py-6 text-sm text-fg-muted">
        {contest.ended ? "Nobody finished this competition." : "No results yet. Be the first."}
      </p>
    );
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[28rem] text-sm">
        <thead className="text-[11px] tracking-wide text-fg-muted uppercase">
          <tr className="border-b border-border">
            <th className="w-10 px-2 py-2 text-start font-medium">#</th>
            <th className="px-2 py-2 text-start font-medium">Player</th>
            <th className="px-2 py-2 text-end font-medium">WPM</th>
            <th className="px-2 py-2 text-end font-medium">Accuracy</th>
            <th
              className="hidden px-2 py-2 text-end font-medium md:table-cell"
              title="Correct | wrong keystrokes"
            >
              Keystrokes
            </th>
            <th
              className="hidden px-2 py-2 text-end font-medium md:table-cell"
              title="Correct | wrong words"
            >
              Words
            </th>
            <th className="px-2 py-2 text-end font-medium" title="Tries">
              Tries
            </th>
            <th className="hidden px-2 py-2 text-end font-medium sm:table-cell">Best</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {contest.standings.map((row) => (
            <StandingRow
              key={row.player.username}
              row={row}
              mine={you?.player.username === row.player.username}
              now={now}
            />
          ))}
          {you && !listed && (
            <>
              <tr aria-hidden="true">
                <td colSpan={8} className="px-2 py-1 text-center text-xs text-fg-subtle">
                  ⋯
                </td>
              </tr>
              <StandingRow row={you} mine now={now} />
            </>
          )}
        </tbody>
      </table>
      {contest.participants > CONTEST_STANDINGS_MAX && (
        <p className="mt-2 text-xs text-fg-muted">
          Showing the top {CONTEST_STANDINGS_MAX} of {contest.participants} players.
        </p>
      )}
    </div>
  );
}

function Winner({ contest }: { contest: ContestDetail }) {
  const leader = contest.leader;
  if (!leader) return null;
  return (
    <div className="flex items-center gap-4 rounded-(--radius-card) border border-accent/40 bg-accent-soft p-4">
      <Avatar name={leader.displayName} url={leader.avatarUrl} size="md" />
      <div className="flex flex-col">
        <span className="text-xs font-medium tracking-wide text-accent uppercase">Winner</span>
        <span className="text-lg font-semibold">
          {leader.displayName}{" "}
          <span className="text-fg-muted tabular-nums">· {Math.round(leader.wpm)} wpm</span>
        </span>
      </div>
    </div>
  );
}

/** Your best so far, and the button that issues the competition's text. */
function StartCard({
  contest,
  starting,
  error,
  onStart,
}: {
  contest: ContestDetail;
  starting: boolean;
  error: string | null;
  onStart: () => void;
}) {
  const { isAuthenticated, user } = useAuth();
  const you = contest.you;
  return (
    <section className="flex flex-col gap-4 rounded-(--radius-card) border border-border bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-col gap-1">
        <h2 className="font-semibold">{you ? "Beat your best" : "Take part"}</h2>
        <p className="text-sm text-fg-muted">
          {CONTEST_TEST_SECONDS / 60}-minute test · the most common{" "}
          {LANGUAGES[contest.language].name} words · the same text every try
        </p>
        {you && (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <span>
              Your best:{" "}
              <span className="font-semibold tabular-nums">{Math.round(you.wpm)} wpm</span> · #
              {you.rank} of {contest.participants} · {you.attempts}{" "}
              {you.attempts === 1 ? "try" : "tries"}
            </span>
            <ShareResult contest={contest} you={you} />
          </p>
        )}
        {error && <p className="text-sm text-error">{error}</p>}
      </div>
      {user?.isGuest ? (
        <Link
          href={`/signup?next=${encodeURIComponent(`/competitions/${contest.code}`)}`}
          className="inline-flex h-10 items-center justify-center rounded-lg bg-accent px-4 text-sm font-medium text-accent-fg hover:opacity-90"
        >
          Create a free account to compete
        </Link>
      ) : isAuthenticated ? (
        <Button pending={starting} onClick={onStart} className="sm:min-w-32">
          {you ? "Try again" : "Start"}
        </Button>
      ) : (
        <Link
          href={`/login?next=${encodeURIComponent(`/competitions/${contest.code}`)}`}
          className="inline-flex h-10 items-center justify-center rounded-lg bg-accent px-4 text-sm font-medium text-accent-fg hover:opacity-90"
        >
          Sign in to compete
        </Link>
      )}
    </section>
  );
}

/** Plays the competition's text; each submission updates the standings. */
function ContestRunner({
  session,
  contest,
  starting,
  onNext,
  onExit,
}: {
  session: ContestSession;
  contest: ContestDetail;
  starting: boolean;
  onNext: () => void;
  onExit: () => void;
}) {
  const next = useCallback(() => {
    if (!starting) onNext();
  }, [starting, onNext]);
  return (
    <IssuedTestRunner
      test={session}
      label={titleOf(contest)}
      onNext={next}
      nextLabel={starting ? "Preparing…" : "Try again"}
      inputLabel="Type the competition text shown"
      dense
      header={
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium tracking-wide text-accent uppercase">Competition</p>
            <h2 className="text-xl font-semibold">{titleOf(contest)}</h2>
          </div>
          <div className="flex items-center gap-4 text-sm">
            {contest.you && (
              <div className="text-end">
                <p className="text-xs text-fg-muted">Your best</p>
                <p className="font-semibold tabular-nums">
                  {Math.round(contest.you.wpm)} wpm · #{contest.you.rank}
                </p>
              </div>
            )}
            <Button variant="ghost" className="h-8 px-2.5 text-xs" onClick={onExit}>
              ← Standings
            </Button>
          </div>
        </div>
      }
    />
  );
}

/** One competition: its countdown, the test, and the standings (the winner once it ends). */
export function ContestView({ code }: { code: string }) {
  const contest = useContest(code);
  const start = useStartContest();
  const refresh = useRefreshContests();
  const [session, setSession] = useState<ContestSession | null>(null);
  const ended = contest.data?.ended ?? false;
  const now = useClock(!!contest.data && !ended);

  const play = () => {
    start.mutate(code, {
      onSuccess: (next) => {
        setSession(next);
        void refresh();
      },
    });
  };

  if (contest.isPending) return <Spinner />;
  if (contest.error) {
    const missing = contest.error instanceof ApiError && contest.error.status === 404;
    return (
      <div className="flex flex-col gap-4">
        <Alert tone={missing ? "info" : "error"}>
          {missing ? "There's no competition at this link." : errorMessage(contest.error)}
        </Alert>
        <Link href="/competitions" className="text-sm text-accent hover:underline">
          ← All competitions
        </Link>
      </div>
    );
  }

  const data = contest.data;
  const left = Date.parse(data.endsAt) - now;
  const over = ended || left <= 0;

  if (session && !over) {
    return (
      <ContestRunner
        key={session.attemptId}
        session={session}
        contest={data}
        starting={start.isPending}
        onNext={play}
        onExit={() => {
          setSession(null);
          void refresh();
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <Link href="/competitions" className="text-sm text-fg-muted hover:text-fg">
        ← All competitions
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <p className="flex items-center gap-2 text-xs font-medium tracking-wide text-accent uppercase">
            <span className="rounded bg-accent-soft px-1.5 py-0.5">{data.language}</span>
            {data.weekly
              ? "Weekly cup · Monday to Monday, UTC"
              : data.daily
                ? "Daily race · a new one at midnight UTC"
                : `${data.visibility === "PRIVATE" ? "Private competition" : "Public competition"} · ${durationLabel(data.durationHours)}`}
          </p>
          <h1 className="text-3xl font-bold tracking-tight">{titleOf(data)}</h1>
          <p className="text-sm text-fg-muted">
            {data.host ? `Created by ${data.host.displayName}` : "TypeBolt"} · {data.participants}{" "}
            {data.participants === 1 ? "player" : "players"} · {data.finished}{" "}
            {data.finished === 1 ? "try" : "tries"}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="text-end" aria-live="off">
            <p className="text-xs text-fg-muted">{over ? "Ended" : "Ends in"}</p>
            <p className="text-2xl font-semibold tabular-nums">
              {over
                ? new Date(data.endsAt).toLocaleString(undefined, {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })
                : countdown(left)}
            </p>
          </div>
          <CopyLink code={data.code} />
        </div>
      </header>

      {over ? (
        <Winner contest={data} />
      ) : (
        <StartCard
          contest={data}
          starting={start.isPending}
          error={start.error ? errorMessage(start.error) : null}
          onStart={play}
        />
      )}

      {data.isHost && data.visibility === "PRIVATE" && !over && (
        <p className="text-sm text-fg-muted">
          This competition isn&apos;t listed. Share its link with the people you want to take part.
        </p>
      )}

      <section aria-labelledby="standings" className="flex flex-col gap-2">
        <h2 id="standings" className="font-semibold">
          {over ? "Final standings" : "Standings"}
        </h2>
        <Standings contest={data} now={now} />
      </section>
    </div>
  );
}

/**
 * Shares the player's standing as a few lines of text (the phone's share sheet, or the
 * clipboard): the competition, place, speed and accuracy, and its link. Nothing is sent
 * anywhere by the site itself.
 */
function ShareResult({ contest, you }: { contest: ContestDetail; you: ContestStanding }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = `${window.location.origin}/competitions/${contest.code}`;
    const day = new Date(contest.startsAt).toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
    const title = contest.weekly
      ? `TypeBolt weekly cup · ${LANGUAGES[contest.language].name} · week of ${day}`
      : contest.daily
        ? `TypeBolt daily race · ${LANGUAGES[contest.language].name} · ${day}`
        : `TypeBolt · ${contest.name ?? "Typing competition"}`;
    const medal = you.rank === 1 ? "🥇" : you.rank === 2 ? "🥈" : you.rank === 3 ? "🥉" : "🏁";
    const text = `${title}\n${medal} #${String(you.rank)} of ${String(contest.participants)} · ${String(Math.round(you.wpm))} wpm · ${String(Math.round(you.accuracy))}% accuracy`;
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title, text, url });
        return;
      }
      await navigator.clipboard.writeText(`${text}\n${url}`);
      setCopied(true);
      window.setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch {
      // Closed the share sheet, or the clipboard was refused: nothing to do.
    }
  };
  return (
    <button
      type="button"
      onClick={() => {
        void share();
      }}
      className="rounded-full border border-border px-2.5 py-0.5 text-xs font-medium text-fg-muted hover:border-accent hover:text-accent"
    >
      {copied ? "Copied ✓" : "Share result"}
    </button>
  );
}
