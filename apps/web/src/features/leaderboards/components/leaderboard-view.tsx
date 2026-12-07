"use client";

import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/features/auth/api";
import { errorMessage } from "@/lib/api-client";

import { useBoard } from "../api";
import { BOARD_OPTIONS, defaultFilters, type BoardFilters } from "../lib/filters";
import { BoardFilterBar } from "./board-filters";
import { BoardTable } from "./board-table";
import { PersonalRankings } from "./personal-rankings";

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

  return (
    <div className="flex flex-col gap-6">
      {isAuthenticated && <PersonalRankings />}
      <div className="flex flex-col gap-3">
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
        <Spinner />
      ) : board.error ? (
        <Alert tone="error">{errorMessage(board.error)}</Alert>
      ) : board.data.entries.length === 0 ? (
        <p className="text-sm text-fg-muted">
          {filters.scope === "friends"
            ? "None of your friends are on this board yet."
            : "Nobody is on this board yet. Be the first!"}
        </p>
      ) : (
        <>
          <BoardTable board={filters.board} entries={board.data.entries} me={board.data.me} />
          <p className="text-xs text-fg-subtle">
            {"season" in board.data
              ? `${board.data.season.name} · ends ${new Date(board.data.season.endsAt).toLocaleDateString()} · `
              : ""}
            {board.data.total} {board.data.total === 1 ? "player" : "players"} · updated{" "}
            {new Date(board.data.computedAt).toLocaleTimeString()} · verified results only
          </p>
        </>
      )}

      {pages > 1 && (
        <div className="flex items-center gap-3 text-sm">
          <Button
            variant="secondary"
            disabled={page <= 1}
            onClick={() => {
              setPage(page - 1);
            }}
          >
            Previous
          </Button>
          <span className="text-fg-muted">
            Page {page} of {pages}
          </span>
          <Button
            variant="secondary"
            disabled={page >= pages}
            onClick={() => {
              setPage(page + 1);
            }}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
