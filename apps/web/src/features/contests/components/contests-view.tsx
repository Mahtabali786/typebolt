"use client";

import {
  LANGUAGE_CODES,
  LANGUAGES,
  type CreateContestRequest,
  type LanguageCode,
} from "@typinglab/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/features/auth/api";
import { errorMessage } from "@/lib/api-client";
import { cx } from "@/lib/cx";

import { useContests, useContestStats, useCreateContest, type ContestListQuery } from "../api";
import { shortSpan } from "../lib/format";
import { CreateContestDialog } from "./create-contest-dialog";
import { TournamentCard } from "@/features/tournaments/components/tournament-card";
import { DailyRaceCard } from "./daily-race-card";

type SortField = "participants" | "finished" | "startsAt" | "endsAt";

const COLUMNS: { field: SortField; label: string; title: string }[] = [
  { field: "participants", label: "Players", title: "Players with a result" },
  { field: "finished", label: "Tries", title: "Results submitted, every try counted" },
  { field: "startsAt", label: "Running", title: "How long it has been running" },
  { field: "endsAt", label: "Ends in", title: "Time left" },
];

/** Most columns read best biggest first; "ends in" reads best soonest first. */
const FIRST_DIRECTION: Record<SortField, "asc" | "desc"> = {
  participants: "desc",
  finished: "desc",
  startsAt: "asc",
  endsAt: "asc",
};

/** A tick every 30 s, so "running" and "ends in" stay current between refreshes. */
function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 30_000);
    return () => {
      clearInterval(timer);
    };
  }, []);
  return now;
}

function LanguageBadge({ language }: { language: LanguageCode }) {
  return (
    <span className="inline-flex w-9 justify-center rounded bg-accent-soft py-0.5 text-[10px] font-semibold text-accent uppercase">
      {language}
    </span>
  );
}

function Stat({ label, value, href }: { label: string; value: string; href?: string | null }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1 text-sm">
      <dt className="text-fg-muted">
        {href ? (
          <Link href={href} className="text-accent hover:underline">
            {label}
          </Link>
        ) : (
          label
        )}
      </dt>
      <dd className="font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

function DayStats() {
  const stats = useContestStats();
  if (stats.isPending) return <Spinner />;
  if (stats.error)
    return <p className="text-sm text-fg-muted">Statistics aren&apos;t available.</p>;
  const day = stats.data;
  return (
    <dl className="flex flex-col">
      <Stat label="Created" value={String(day.created)} />
      <Stat label="Players" value={String(day.participants)} />
      <Stat label="Tries" value={String(day.finished)} />
      <div className="my-2 border-t border-border" />
      <Stat label="Average players" value={String(day.averageParticipants)} />
      <Stat
        label="Most players"
        value={String(day.highest.participants)}
        href={day.highest.code && `/competitions/${day.highest.code}`}
      />
    </dl>
  );
}

/**
 * The competitions page: running public competitions (language filter, sortable columns,
 * pages), creating one, and the last day's statistics.
 */
export function ContestsView() {
  const router = useRouter();
  const { isAuthenticated: signedIn, isLoading, user } = useAuth();
  // Guests race only: competitions need an account.
  const isAuthenticated = signedIn && user?.isGuest !== true;
  const now = useNow();
  const [query, setQuery] = useState<ContestListQuery>({
    page: 1,
    language: "all",
    sort: "endsAt",
  });
  const contests = useContests(query);
  const create = useCreateContest();
  const [creating, setCreating] = useState(false);

  const sortField = query.sort.replace("-", "") as SortField;
  const descending = query.sort.startsWith("-");
  const sortBy = (field: SortField) => {
    const first = FIRST_DIRECTION[field];
    const next: "asc" | "desc" = field === sortField ? (descending ? "asc" : "desc") : first;
    setQuery((current) => ({
      ...current,
      page: 1,
      sort: next === "desc" ? `-${field}` : field,
    }));
  };

  const onCreate = (request: CreateContestRequest) => {
    create.mutate(request, {
      onSuccess: (contest) => {
        router.push(`/competitions/${contest.code}`);
      },
    });
  };

  const pagination = contests.data?.pagination;

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-bold tracking-tight">Competitions</h1>
          <p className="text-sm text-fg-muted">
            Everyone types the same text. Try as often as you like; your best result counts.
          </p>
        </div>
        {isAuthenticated ? (
          <Button
            onClick={() => {
              create.reset();
              setCreating(true);
            }}
          >
            New competition
          </Button>
        ) : (
          !isLoading && (
            <Link
              href="/login?next=%2Fcompetitions"
              className="rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-surface-muted"
            >
              Sign in to create one
            </Link>
          )
        )}
      </header>

      <div className="grid gap-3 lg:grid-cols-2">
        <DailyRaceCard language={query.language === "all" ? "en" : query.language} />
        <DailyRaceCard language={query.language === "all" ? "en" : query.language} kind="weekly" />
      </div>
      <TournamentCard />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <section aria-labelledby="running" className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <h2 id="running" className="font-semibold">
              Running now
              {pagination && (
                <span className="ms-2 text-sm font-normal text-fg-muted tabular-nums">
                  {pagination.totalItems}
                </span>
              )}
            </h2>
            <Select
              aria-label="Filter competitions by language"
              value={query.language}
              className="h-8 text-xs"
              options={[
                { value: "all" as const, label: "All languages" },
                ...LANGUAGE_CODES.map((code) => ({ value: code, label: LANGUAGES[code].name })),
              ]}
              onChange={(language) => {
                setQuery((current) => ({ ...current, page: 1, language }));
              }}
            />
          </div>

          {contests.isPending ? (
            <Spinner />
          ) : contests.error ? (
            <Alert tone="error">{errorMessage(contests.error)}</Alert>
          ) : contests.data.items.length === 0 ? (
            <p className="border-y border-border py-6 text-sm text-fg-muted">
              No competitions are running{query.language === "all" ? "" : " in this language"} right
              now.
              {isAuthenticated && (
                <>
                  {" "}
                  <button
                    type="button"
                    className="text-accent underline"
                    onClick={() => {
                      setCreating(true);
                    }}
                  >
                    Start one
                  </button>
                  .
                </>
              )}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[36rem] text-sm">
                <thead className="text-[11px] tracking-wide text-fg-muted uppercase">
                  <tr className="border-b border-border">
                    <th className="px-2 py-2 text-start font-medium">Competition</th>
                    <th className="px-2 py-2 text-start font-medium">Leader</th>
                    {COLUMNS.map((column) => {
                      const active = column.field === sortField;
                      return (
                        <th
                          key={column.field}
                          className="px-2 py-2 text-end font-medium"
                          aria-sort={active ? (descending ? "descending" : "ascending") : "none"}
                        >
                          <button
                            type="button"
                            title={column.title}
                            onClick={() => {
                              sortBy(column.field);
                            }}
                            className={cx(
                              "inline-flex items-center gap-1 uppercase hover:text-fg",
                              active && "text-fg",
                            )}
                          >
                            {column.label}
                            <span aria-hidden="true" className={active ? "" : "opacity-0"}>
                              {descending ? "↓" : "↑"}
                            </span>
                          </button>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {contests.data.items.map((contest) => {
                    const href = `/competitions/${contest.code}`;
                    return (
                      <tr
                        key={contest.code}
                        className="cursor-pointer hover:bg-surface-muted/60"
                        onClick={() => {
                          router.push(href);
                        }}
                      >
                        <td className="px-2 py-2.5">
                          <Link
                            href={href}
                            className="flex items-center gap-3"
                            onClick={(event) => {
                              event.stopPropagation();
                            }}
                          >
                            <LanguageBadge language={contest.language} />
                            <span className="flex min-w-0 flex-col">
                              <span className="truncate font-medium">
                                {contest.name ?? LANGUAGES[contest.language].nativeName}
                              </span>
                              <span className="truncate text-xs text-fg-muted">
                                {contest.host ? `by ${contest.host.displayName}` : "TypeBolt"}
                              </span>
                            </span>
                          </Link>
                        </td>
                        <td className="px-2 py-2.5">
                          {contest.leader ? (
                            <span className="flex items-center gap-2">
                              <Avatar
                                name={contest.leader.displayName}
                                url={contest.leader.avatarUrl}
                                size="xs"
                              />
                              <span className="truncate">{contest.leader.displayName}</span>
                              <span className="text-xs text-fg-muted tabular-nums">
                                {Math.round(contest.leader.wpm)}
                              </span>
                            </span>
                          ) : (
                            <span className="text-xs text-fg-subtle">No results yet</span>
                          )}
                        </td>
                        <td className="px-2 py-2.5 text-end tabular-nums">
                          {contest.participants}
                        </td>
                        <td className="px-2 py-2.5 text-end tabular-nums">{contest.finished}</td>
                        <td className="px-2 py-2.5 text-end text-fg-muted tabular-nums">
                          {shortSpan(now - Date.parse(contest.startsAt))}
                        </td>
                        <td className="px-2 py-2.5 text-end font-medium tabular-nums">
                          {shortSpan(Date.parse(contest.endsAt) - now)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {pagination && pagination.totalPages > 1 && (
            <nav aria-label="Pages" className="flex items-center justify-between gap-3 text-sm">
              <Button
                variant="secondary"
                disabled={query.page <= 1}
                onClick={() => {
                  setQuery((current) => ({ ...current, page: current.page - 1 }));
                }}
              >
                Previous
              </Button>
              <span className="text-fg-muted tabular-nums">
                Page {query.page} of {pagination.totalPages}
              </span>
              <Button
                variant="secondary"
                disabled={query.page >= pagination.totalPages}
                onClick={() => {
                  setQuery((current) => ({ ...current, page: current.page + 1 }));
                }}
              >
                Next
              </Button>
            </nav>
          )}
        </section>

        <aside className="flex flex-col gap-6">
          <section className="flex flex-col gap-2 rounded-(--radius-card) border border-border bg-surface p-4">
            <h2 className="text-sm font-semibold">How it works</h2>
            <p className="text-sm text-fg-muted">
              A competition is a one-minute test that runs for 24 hours (a private one can run for 3
              or 7 days). Type it as often as you like: only your best result counts. When it ends,
              the fastest typist wins.
            </p>
          </section>
          <section className="flex flex-col gap-1 rounded-(--radius-card) border border-border bg-surface p-4">
            <h2 className="mb-1 text-sm font-semibold">Last 24 hours</h2>
            <DayStats />
          </section>
          <Link href="/race" className="text-sm text-accent hover:underline">
            Race other typists live →
          </Link>
        </aside>
      </div>

      <section className="max-w-3xl border-t border-border pt-8 text-sm text-fg-muted">
        <h2 className="mb-2 text-base font-semibold text-fg">Typing competitions</h2>
        <p>
          Typing competitions are open typing tests that stay up for a day, or for three or seven
          days when private. Every player types the same text, results go onto one leaderboard, and
          the fastest, most accurate typists take the top places. Anyone with an account can start
          one and share its link with friends, a class or a team. Results are checked like any other
          test, so only genuine typing counts.
        </p>
      </section>

      {creating && (
        <CreateContestDialog
          language={query.language === "all" ? "en" : query.language}
          pending={create.isPending}
          error={create.error ? errorMessage(create.error) : null}
          onClose={() => {
            setCreating(false);
          }}
          onCreate={onCreate}
        />
      )}
    </div>
  );
}
