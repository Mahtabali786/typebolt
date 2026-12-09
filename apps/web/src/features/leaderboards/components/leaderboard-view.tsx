"use client";

import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { useAuth } from "@/features/auth/api";
import { errorMessage } from "@/lib/api-client";

import { useBoard } from "../api";
import { BOARD_OPTIONS, defaultFilters, type BoardFilters } from "../lib/filters";
import { BoardFilterBar } from "./board-filters";
import { BoardTable, BoardTableSkeleton } from "./board-table";
import { PersonalRankings } from "./personal-rankings";
import { Podium } from "./podium";

const PAGE_SIZE = 25;

/** Speed, multiplayer and rating boards with their filters and the viewer's own rank. */
export function LeaderboardView() {
  const { isAuthenticated } = useAuth();
  const [filters, setFilters] = useState<BoardFilters>(() => defaultFilters("speed"));
  const [page, setPage] = useState(1);
  const board = useBoard(filters, page);

  const change = (next: BoardFilters) => {
    setFilters(next);
    setPage(1);
  };
  const pages = board.data ? Math.max(1, Math.ceil(board.data.total / PAGE_SIZE)) : 1;

  const entries = board.data?.entries ?? [];
  // Page one opens with the podium; the table carries on from fourth place.
  const podium = page === 1 && entries.length >= 3 ? entries.slice(0, 3) : [];
  const rows = podium.length > 0 ? entries.slice(3) : entries;

  return (
    <div className="flex flex-col gap-8">
      {isAuthenticated && <PersonalRankings />}

      <div className="flex flex-col gap-3 rounded-2xl bg-surface-muted/50 p-3 ring-1 ring-border/50 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <SegmentedControl
          label="Leaderboard"
          options={BOARD_OPTIONS}
          value={filters.board}
          onChange={(name) => {
            change(defaultFilters(name, filters.scope));
          }}
        />
        <BoardFilterBar filters={filters} signedIn={isAuthenticated} onChange={change} />
      </div>

      {board.isPending ? (
        <BoardTableSkeleton />
      ) : board.error ? (
        <Alert tone="error">{errorMessage(board.error)}</Alert>
      ) : entries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border px-6 py-14 text-center">
          <p className="font-semibold">Nobody here yet</p>
          <p className="mt-1 text-sm text-fg-muted">
            {filters.scope === "friends"
              ? "None of your friends are on this board yet."
              : "Finish a verified test to take the first place."}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {podium.length > 0 && <Podium entries={podium} meRank={board.data.me?.rank ?? null} />}
          {rows.length > 0 && (
            <BoardTable board={filters.board} entries={rows} me={board.data.me} />
          )}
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
            <span aria-hidden="true">·</span>
            <span>Updated {new Date(board.data.computedAt).toLocaleTimeString()}</span>
          </p>
        </div>
      )}

      {pages > 1 && (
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
