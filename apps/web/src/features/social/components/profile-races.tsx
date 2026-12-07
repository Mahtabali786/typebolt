"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { formatDelta, ordinal } from "@/features/multiplayer/lib/race";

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
  return (
    <div className="flex flex-col gap-3">
      <table className="w-full text-sm">
        <thead className="text-xs text-fg-muted">
          <tr>
            <th className="py-2 text-start font-medium">Date</th>
            <th className="py-2 text-start font-medium">Race</th>
            <th className="py-2 text-end font-medium">Place</th>
            <th className="py-2 text-end font-medium">WPM</th>
            <th className="py-2 text-end font-medium">Rating</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {items.map((race) => (
            <tr key={race.competitionId}>
              <td className="py-2">{new Date(race.endedAt).toLocaleDateString()}</td>
              <td className="py-2 text-fg-muted">
                {TYPE_LABELS[race.type]} · {race.players}{" "}
                {race.players === 1 ? "player" : "players"}
              </td>
              <td className="py-2 text-end tabular-nums">
                {race.place === null ? "–" : ordinal(race.place)}
              </td>
              <td className="py-2 text-end tabular-nums">
                {race.wpm === null ? "–" : Math.round(race.wpm)}
              </td>
              <td className="py-2 text-end tabular-nums">
                {race.ratingDelta === null ? "–" : formatDelta(race.ratingDelta)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {pagination.totalPages > 1 && (
        <div className="flex items-center gap-3 text-sm">
          <Button
            variant="secondary"
            className="h-8 text-xs"
            disabled={page <= 1}
            onClick={() => {
              setPage(page - 1);
            }}
          >
            Newer
          </Button>
          <Button
            variant="secondary"
            className="h-8 text-xs"
            disabled={page >= pagination.totalPages}
            onClick={() => {
              setPage(page + 1);
            }}
          >
            Older
          </Button>
        </div>
      )}
    </div>
  );
}
