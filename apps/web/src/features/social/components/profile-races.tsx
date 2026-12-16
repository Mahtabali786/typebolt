"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { formatDelta, ordinal } from "@/features/multiplayer/lib/race";
import { cx } from "@/lib/cx";

import { useProfileRaces } from "../api";

const TYPE_LABELS = {
  QUICK: "Quick",
  PRIVATE: "Private",
  RANKED: "Ranked",
  TOURNAMENT: "Tournament",
} as const;

/** A user's competition history on their profile. */
export function ProfileRaces({ username }: { username: string }) {
  const [page, setPage] = useState(1);
  const races = useProfileRaces(username, page);
  if (races.isPending) return <Spinner />;
  if (races.error || races.data.items.length === 0) {
    return <p className="text-sm text-fg-muted">No races yet.</p>;
  }
  const { items, pagination } = races.data;
  const date = (iso: string) =>
    new Date(iso).toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-xs text-fg-muted">
            <tr className="border-b border-border">
              <th className="py-2.5 text-start font-medium">Date</th>
              <th className="px-3 py-2.5 text-start font-medium">Race</th>
              <th className="py-2.5 text-center font-medium">Place</th>
              <th className="py-2.5 ps-3 text-end font-medium">WPM</th>
              <th className="hidden py-2.5 text-end font-medium sm:table-cell">Rating</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.map((race) => (
              <tr key={race.competitionId}>
                <td className="py-3 whitespace-nowrap">{date(race.endedAt)}</td>
                <td className="px-3 py-3 text-fg-muted">
                  {TYPE_LABELS[race.type]} · {race.players}{" "}
                  {race.players === 1 ? "player" : "players"}
                </td>
                <td className="py-3 text-center">
                  {race.place === null ? (
                    <span className="text-fg-subtle">–</span>
                  ) : (
                    <span
                      className={cx(
                        "inline-block min-w-10 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums",
                        race.place === 1
                          ? "bg-accent text-accent-fg"
                          : race.place <= 3
                            ? "bg-accent-soft text-accent"
                            : "bg-surface-muted text-fg-muted",
                      )}
                    >
                      {ordinal(race.place)}
                    </span>
                  )}
                </td>
                <td className="py-3 ps-3 text-end font-semibold tabular-nums">
                  {race.wpm === null ? "–" : Math.round(race.wpm)}
                </td>
                <td
                  className={cx(
                    "hidden py-3 text-end tabular-nums sm:table-cell",
                    race.ratingDelta === null
                      ? "text-fg-subtle"
                      : race.ratingDelta >= 0
                        ? "text-success"
                        : "text-error",
                  )}
                >
                  {race.ratingDelta === null ? "–" : formatDelta(race.ratingDelta)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between gap-3 text-sm">
        <div className="flex gap-2">
          <Button
            variant="secondary"
            className="h-8 text-xs"
            disabled={page <= 1}
            onClick={() => {
              setPage(page - 1);
            }}
          >
            ‹ Newer
          </Button>
          <Button
            variant="secondary"
            className="h-8 text-xs"
            disabled={page >= pagination.totalPages}
            onClick={() => {
              setPage(page + 1);
            }}
          >
            Older ›
          </Button>
        </div>
        <span className="text-xs text-fg-muted tabular-nums">
          Page {pagination.page} of {Math.max(1, pagination.totalPages)}
        </span>
      </div>
    </div>
  );
}
