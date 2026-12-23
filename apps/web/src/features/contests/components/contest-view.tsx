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

/** What kind of competition this is, for its small label. */
function kindLabel(contest: ContestDetail): string {
  if (contest.weekly) return "Weekly cup";
  if (contest.daily) return "Daily race";
  return contest.visibility === "PRIVATE" ? "Private competition" : "Competition";
}

function CopyLink({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="cp-button-ghost cp-button-sm"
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
      {copied ? "Link copied ✓" : "Copy link"}
    </button>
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
    <tr data-mine={mine ? "" : undefined}>
      <td>
        <RankBadge rank={row.rank} />
      </td>
      <td>
        <Link href={`/u/${row.player.username}`} className="flex min-w-0 items-center gap-2">
          <Avatar name={row.player.displayName} url={row.player.avatarUrl} size="xs" />
          <span className="truncate font-medium hover:underline">{row.player.displayName}</span>
          {mine && <span className="text-xs text-accent">you</span>}
        </Link>
      </td>
      <td className="text-end font-semibold tabular-nums">{Math.round(row.wpm)}</td>
      <td className="text-end tabular-nums">{row.accuracy.toFixed(1)}%</td>
      <td className="hidden text-end tabular-nums md:table-cell">
        <span className="text-success">{row.correctChars}</span>
        <span className="text-fg-muted"> | </span>
        <span className="text-error">{row.incorrectChars}</span>
      </td>
      <td className="hidden text-end tabular-nums md:table-cell">
        <span className="text-success">{row.correctWords}</span>
        <span className="text-fg-muted"> | </span>
        <span className="text-error">{row.wrongWords}</span>
      </td>
      <td className="text-end text-fg-muted tabular-nums">{row.attempts}</td>
      <td className="hidden text-end text-fg-muted tabular-nums sm:table-cell">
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
      <div className="cp-card cp-empty">
        <span className="cp-empty-icon" aria-hidden="true">
          🏁
        </span>
        <p className="font-semibold">
          {contest.ended ? "Nobody finished this competition" : "No results yet"}
        </p>
        <p className="text-sm text-fg-muted">
          {contest.ended
            ? "It ended without a single finished try."
            : "Be the first on the board: your best try sets the time to beat."}
        </p>
      </div>
    );
  }
  return (
    <div className="cp-card overflow-x-auto">
      <table className="cp-table min-w-[28rem]">
        <thead>
          <tr>
            <th className="w-12 text-start">#</th>
            <th className="text-start">Player</th>
            <th className="text-end">WPM</th>
            <th className="text-end">Accuracy</th>
            <th className="hidden text-end md:table-cell" title="Correct | wrong keystrokes">
              Keystrokes
            </th>
            <th className="hidden text-end md:table-cell" title="Correct | wrong words">
              Words
            </th>
            <th className="text-end" title="Tries">
              Tries
            </th>
            <th className="hidden text-end sm:table-cell">Best</th>
          </tr>
        </thead>
        <tbody>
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
                <td colSpan={8} className="py-1 text-center text-xs text-fg-muted">
                  ⋯
                </td>
              </tr>
              <StandingRow row={you} mine now={now} />
            </>
          )}
        </tbody>
      </table>
      {contest.participants > CONTEST_STANDINGS_MAX && (
        <p className="border-t border-border px-3 py-2 text-xs text-fg-muted">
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
    <div className="cp-hero flex items-center gap-4 p-5">
      <span className="text-3xl" aria-hidden="true">
        🏆
      </span>
      <Avatar name={leader.displayName} url={leader.avatarUrl} size="md" />
      <div className="flex flex-col gap-1">
        <span className="cp-eyebrow self-start">Winner</span>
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
    <section className="cp-card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
      <div className="flex flex-col gap-1.5">
        <h2 className="cp-title text-lg">{you ? "Beat your best" : "Take part"}</h2>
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
          className="cp-button"
        >
          Create a free account to compete
        </Link>
      ) : isAuthenticated ? (
        <button
          type="button"
          className="cp-button sm:min-w-36"
          disabled={starting}
          aria-busy={starting}
          onClick={onStart}
        >
          {starting ? <Spinner /> : null}
          {starting ? "Preparing…" : you ? "Try again" : "Start the test"}
        </button>
      ) : (
        <Link
          href={`/login?next=${encodeURIComponent(`/competitions/${contest.code}`)}`}
          className="cp-button"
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
  ended,
  onNext,
  onExit,
}: {
  session: ContestSession;
  contest: ContestDetail;
  starting: boolean;
  /** The deadline passed during this run: it still counts, but there's no next try. */
  ended: boolean;
  onNext: () => void;
  onExit: () => void;
}) {
  const next = useCallback(() => {
    if (ended) onExit();
    else if (!starting) onNext();
  }, [ended, starting, onNext, onExit]);
  return (
    <IssuedTestRunner
      test={session}
      label={titleOf(contest)}
      onNext={next}
      nextLabel={ended ? "Final standings" : starting ? "Preparing…" : "Try again"}
      inputLabel="Type the competition text shown"
      dense
      header={
        <div className="cp-root flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col items-start gap-1.5">
            <span className="cp-eyebrow">{kindLabel(contest)}</span>
            <h2 className="cp-title text-2xl">{titleOf(contest)}</h2>
          </div>
          <div className="flex items-center gap-3 text-sm">
            {contest.you && (
              <div className="cp-card px-3.5 py-2 text-end">
                <p className="text-[11px] font-semibold tracking-wide text-fg-muted uppercase">
                  Your best
                </p>
                <p className="font-bold tabular-nums">
                  {Math.round(contest.you.wpm)} wpm · #{contest.you.rank}
                </p>
              </div>
            )}
            <button type="button" className="cp-back" onClick={onExit}>
              <span aria-hidden="true">←</span> Standings
            </button>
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

  // A run started before the deadline still counts (the server checks its start time), so
  // it isn't taken away when the competition ends mid-test.
  if (session) {
    return (
      <ContestRunner
        key={session.attemptId}
        session={session}
        contest={data}
        starting={start.isPending}
        ended={over}
        onNext={play}
        onExit={() => {
          setSession(null);
          void refresh();
        }}
      />
    );
  }

  return (
    <div className="cp-root mx-auto flex w-full max-w-content flex-col gap-6">
      <Link href="/competitions" className="cp-back">
        <span aria-hidden="true">←</span> All competitions
      </Link>

      <header className="cp-hero flex flex-wrap items-start justify-between gap-6 p-6 sm:p-8">
        <div className="flex min-w-0 flex-col items-start gap-2.5">
          <span className="cp-eyebrow">
            <span className="rounded-full bg-accent px-1.5 text-[10px] text-accent-fg uppercase">
              {data.language}
            </span>
            {data.weekly
              ? "Weekly cup · Monday to Monday, UTC"
              : data.daily
                ? "Daily race · a new one at midnight UTC"
                : `${data.visibility === "PRIVATE" ? "Private competition" : "Public competition"} · ${durationLabel(data.durationHours)}`}
          </span>
          <h1 className="cp-title text-4xl sm:text-5xl">{titleOf(data)}</h1>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-fg-muted">
            <span>{data.host ? `Created by ${data.host.displayName}` : "By TypeBolt"}</span>
            <span aria-hidden="true">·</span>
            <span>
              <span className="font-semibold text-fg tabular-nums">{data.participants}</span>{" "}
              {data.participants === 1 ? "player" : "players"}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <span className="font-semibold text-fg tabular-nums">{data.finished}</span>{" "}
              {data.finished === 1 ? "try" : "tries"}
            </span>
          </p>
        </div>
        <div className="flex flex-col items-start gap-3 sm:items-end">
          <div className="sm:text-end" aria-live="off">
            <p className="text-[11px] font-semibold tracking-wide text-fg-muted uppercase">
              {over ? "Ended" : "Ends in"}
            </p>
            <p className="cp-countdown mt-1">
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

      <section aria-labelledby="standings" className="flex flex-col gap-3">
        <h2 id="standings" className="cp-title text-xl">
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
