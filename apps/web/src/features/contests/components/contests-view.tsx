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
import { DailyRaceCard } from "./daily-race-card";

type SortField = "participants" | "finished" | "startsAt" | "endsAt";

const COLUMNS: { field: SortField; label: string; title: string; wide?: boolean }[] = [
  { field: "participants", label: "Players", title: "Players with a result" },
  { field: "finished", label: "Tries", title: "Results submitted, every try counted", wide: true },
  { field: "startsAt", label: "Running", title: "How long it has been running", wide: true },
  { field: "endsAt", label: "Ends in", title: "Time left" },
];

/** Columns a phone has no room for: the competition's own page has them. */
const WIDE_ONLY = "hidden sm:table-cell";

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
    <span className="hidden w-9 shrink-0 justify-center rounded bg-accent-soft py-0.5 text-[10px] font-semibold text-accent uppercase sm:inline-flex">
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
  if (stats.isPending) {
    return (
      <div className="min-h-44">
        <Spinner />
      </div>
    );
  }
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
    <div className="cp-root mx-auto flex w-full max-w-content flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="cp-title text-4xl sm:text-5xl">Typing competitions</h1>
          <p className="mt-2 text-fg-muted">
            Everyone types the same text. Try as often as you like; your best result counts.
          </p>
        </div>
        {isAuthenticated ? (
          <button
            type="button"
            className="cp-button"
            onClick={() => {
              create.reset();
              setCreating(true);
            }}
          >
            <span aria-hidden="true">+</span> New competition
          </button>
        ) : (
          // Its space is kept while the sign-in check runs, so the page below doesn't move.
          <Link
            href="/login?next=%2Fcompetitions"
            className={cx("cp-button-ghost", isLoading && "invisible")}
          >
            Sign in to create one
          </Link>
        )}
      </header>

      <div className="grid gap-3 lg:grid-cols-2">
        <DailyRaceCard language={query.language === "all" ? "en" : query.language} />
        <DailyRaceCard language={query.language === "all" ? "en" : query.language} kind="weekly" />
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <section aria-labelledby="running" className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <h2 id="running" className="cp-title flex items-center gap-2 text-xl">
              Running now
              {pagination && (
                <span className="cp-eyebrow tabular-nums">{pagination.totalItems}</span>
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
            <div className="min-h-64">
              <Spinner />
            </div>
          ) : contests.error ? (
            <Alert tone="error">{errorMessage(contests.error)}</Alert>
          ) : contests.data.items.length === 0 ? (
            <div className="cp-card cp-empty">
              <span className="cp-empty-icon" aria-hidden="true">
                🏆
              </span>
              <p className="font-semibold">
                No competitions running{query.language === "all" ? "" : " in this language"}
              </p>
              <p className="text-sm text-fg-muted">
                Start one and share its link with friends, a class or a team.
              </p>
              {isAuthenticated && (
                <button
                  type="button"
                  className="cp-button cp-button-sm mt-3"
                  onClick={() => {
                    create.reset();
                    setCreating(true);
                  }}
                >
                  Start a competition
                </button>
              )}
            </div>
          ) : (
            <div className="cp-card overflow-x-auto">
              <table className="cp-table sm:min-w-[36rem]">
                <thead>
                  <tr>
                    <th className="text-start">Competition</th>
                    <th className={cx("text-start", WIDE_ONLY)}>Leader</th>
                    {COLUMNS.map((column) => {
                      const active = column.field === sortField;
                      return (
                        <th
                          key={column.field}
                          className={cx("text-end", column.wide && WIDE_ONLY)}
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
                <tbody>
                  {contests.data.items.map((contest) => {
                    const href = `/competitions/${contest.code}`;
                    return (
                      <tr
                        key={contest.code}
                        className="cursor-pointer"
                        onClick={() => {
                          router.push(href);
                        }}
                      >
                        <td>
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
                        <td className={WIDE_ONLY}>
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
                            <span className="text-xs text-fg-muted">No results yet</span>
                          )}
                        </td>
                        <td className="text-end tabular-nums">{contest.participants}</td>
                        <td className={cx("text-end tabular-nums", WIDE_ONLY)}>
                          {contest.finished}
                        </td>
                        <td className={cx("text-end text-fg-muted tabular-nums", WIDE_ONLY)}>
                          {shortSpan(now - Date.parse(contest.startsAt))}
                        </td>
                        <td className="text-end font-semibold tabular-nums">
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
          <section className="cp-card flex flex-col gap-2 p-5">
            <h2 className="cp-title text-base">How it works</h2>
            <p className="text-sm text-fg-muted">
              A competition is a one-minute test that runs for 24 hours (a private one can run for 3
              or 7 days). Type it as often as you like: only your best result counts. When it ends,
              the fastest typist wins.
            </p>
          </section>
          <section className="cp-card flex flex-col gap-1 p-5">
            <h2 className="cp-title mb-1 text-base">Last 24 hours</h2>
            <DayStats />
          </section>
          <Link href="/race" className="cp-button-ghost">
            Race other typists live <span aria-hidden="true">→</span>
          </Link>
        </aside>
      </div>

      <section className="max-w-3xl border-t border-border pt-8 text-sm leading-relaxed text-fg-muted">
        <h2 className="cp-title mb-2 text-lg">About the competitions</h2>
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
