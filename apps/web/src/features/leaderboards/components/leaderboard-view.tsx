"use client";

import Link from "next/link";
import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Icon } from "@/features/analytics/components/icons";
import { useAuth } from "@/features/auth/api";
import { errorMessage } from "@/lib/api-client";

import { useBoard } from "../api";
import type { BoardEntry } from "../lib/columns";
import {
  defaultFilters,
  TABS,
  tabFilters,
  type BoardFilters,
  type Scope,
  type TabId,
} from "../lib/filters";
import { nextMilestone } from "../lib/player";
import { BoardFilterBar } from "./board-filters";
import { BoardTable, BoardTableSkeleton } from "./board-table";
import { ChampionWall, PeriodChampions } from "./champions";
import { Hero } from "./hero";
import { RisingStars, UpcomingChallenge, YourAchievements } from "./side-panels";

const PAGE_SIZE = 25;

/** How to get onto each board. */
const JOIN_HINT = {
  speed: "Finish a verified test to take first place.",
  races: "Finish a race to get on this board.",
  rating: "Play a ranked race to earn your rating.",
} as const;
const SPEED_FALLBACK = defaultFilters("speed");

/** A nudge toward the next milestone above the viewer's rank. */
function ClimbHigher({
  me,
  signedIn,
  board,
}: {
  me: BoardEntry | null;
  signedIn: boolean;
  board: BoardFilters["board"];
}) {
  const goal = me ? nextMilestone(me.rank) : null;
  const line = !signedIn
    ? "Sign in and finish a verified test to get ranked."
    : !me
      ? JOIN_HINT[board]
      : goal
        ? `Pass ${String(goal.places)} ${goal.places === 1 ? "player" : "players"} to reach ${goal.target === 1 ? "first place" : `the top ${String(goal.target)}`}.`
        : "You're on top. Defend your crown!";
  return (
    <Link
      href={signedIn ? (board === "speed" ? "/" : "/race") : "/login?next=/leaderboards"}
      className="lb-promo flex items-center gap-3 px-4 py-2.5 hover:brightness-105 sm:ms-auto"
    >
      <Icon name="bolt" className="size-6 text-(--gold-2)" filled />
      <span className="flex flex-col">
        <span className="text-sm font-bold">Climb higher</span>
        <span className="text-xs text-fg-muted">{line}</span>
      </span>
      <Icon name="trend" className="ms-2 size-6 text-accent" />
    </Link>
  );
}

/** The leaderboard arena: podium, every board and champions list, and the viewer's standing. */
export function LeaderboardView() {
  const { isAuthenticated } = useAuth();
  const [tab, setTab] = useState<TabId>("speed");
  const [filters, setFilters] = useState<BoardFilters>(SPEED_FALLBACK);
  const [page, setPage] = useState(1);
  const showsBoard = tabFilters(tab, filters.scope) !== null;
  // The hero always shows a podium: the tab's own board, or the speed board on champion walls.
  const board = useBoard(showsBoard ? filters : SPEED_FALLBACK, showsBoard ? page : 1);

  const openTab = (next: TabId, scope: Scope = filters.scope) => {
    setTab(next);
    const nextFilters = tabFilters(next, scope);
    if (nextFilters) setFilters(nextFilters);
    setPage(1);
  };
  const change = (next: BoardFilters) => {
    setFilters(next);
    setPage(1);
  };

  const entries: readonly BoardEntry[] = board.data?.entries ?? [];
  const top = page === 1 ? entries.slice(0, 3) : [];
  const pages = board.data ? Math.max(1, Math.ceil(board.data.total / PAGE_SIZE)) : 1;
  const risers = board.data && "risers" in board.data ? board.data.risers : null;

  return (
    <div className="lb-root flex flex-col gap-5">
      <Hero top={top} me={board.data?.me ?? null} total={board.data?.total ?? 0} />

      <div
        role="tablist"
        aria-label="Leaderboards"
        className="lb-card flex [scrollbar-width:thin] gap-1 overflow-x-auto p-1.5"
      >
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className="lb-tab"
            onClick={() => {
              openTab(item.id);
            }}
          >
            <Icon
              name={item.icon}
              className="size-4.5 text-(--gold-2)"
              filled={item.icon !== "laurel"}
            />
            {item.label}
          </button>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-4">
          {showsBoard && (
            <div className="flex flex-wrap items-center gap-3">
              <BoardFilterBar
                filters={filters}
                signedIn={isAuthenticated}
                lockPeriod={tab === "day" || tab === "week" || tab === "month"}
                onChange={change}
              />
              <ClimbHigher
                me={board.data?.me ?? null}
                signedIn={isAuthenticated}
                board={filters.board}
              />
            </div>
          )}

          {(tab === "day" || tab === "week" || tab === "month") && <PeriodChampions period={tab} />}

          {!showsBoard ? (
            <ChampionWall kind={tab === "hall" ? "hall" : "competition"} />
          ) : board.isPending ? (
            <BoardTableSkeleton />
          ) : board.error ? (
            <Alert tone="error">{errorMessage(board.error)}</Alert>
          ) : entries.length === 0 ? (
            <div className="lb-card px-6 py-14 text-center">
              <Icon name="trophy" className="mx-auto size-10 text-(--gold-2)" />
              <p className="mt-2 font-semibold">Nobody here yet</p>
              <p className="mt-1 text-sm text-fg-muted">
                {filters.scope === "friends"
                  ? "None of your friends are on this board yet."
                  : JOIN_HINT[filters.board]}
              </p>
            </div>
          ) : (
            <>
              <BoardTable board={filters.board} entries={entries} me={board.data.me} />
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
                  Verified results only
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {board.data.total} {board.data.total === 1 ? "player" : "players"}
                </span>
                {"season" in board.data && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      {board.data.season.name}, ends{" "}
                      {new Date(board.data.season.endsAt).toLocaleDateString()}
                    </span>
                  </>
                )}
                {filters.board === "speed" && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Δ is places moved since yesterday</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>Updated {new Date(board.data.computedAt).toLocaleTimeString()}</span>
              </p>
            </>
          )}

          {showsBoard && pages > 1 && (
            <nav aria-label="Pages" className="flex flex-wrap items-center justify-center gap-1.5">
              <Button
                variant="secondary"
                disabled={page <= 1}
                onClick={() => {
                  setPage(page - 1);
                }}
              >
                Previous
              </Button>
              {pageList(page, pages).map((item, index) =>
                item === null ? (
                  <span key={`gap-${String(index)}`} className="px-1 text-fg-subtle">
                    …
                  </span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    aria-current={item === page ? "page" : undefined}
                    onClick={() => {
                      setPage(item);
                    }}
                    className={
                      item === page
                        ? "size-9 rounded-full bg-accent text-sm font-semibold text-accent-fg"
                        : "size-9 rounded-full text-sm text-fg-muted hover:bg-surface-muted hover:text-fg"
                    }
                  >
                    {item}
                  </button>
                ),
              )}
              <Button
                variant="secondary"
                disabled={page >= pages}
                onClick={() => {
                  setPage(page + 1);
                }}
              >
                Next
              </Button>
            </nav>
          )}
        </div>

        <aside className="flex flex-col gap-4" aria-label="Highlights">
          <RisingStars risers={risers} />
          <YourAchievements />
          <UpcomingChallenge />
        </aside>
      </div>
    </div>
  );
}

/** Page numbers to show: the first, the last and two either side of the current; null is a gap. */
function pageList(page: number, pages: number): (number | null)[] {
  const shown = new Set([1, pages, page - 2, page - 1, page, page + 1, page + 2]);
  const list: (number | null)[] = [];
  let previous = 0;
  for (const item of [...shown].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b)) {
    if (item - previous > 1) list.push(null);
    list.push(item);
    previous = item;
  }
  return list;
}
