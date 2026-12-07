"use client";

import Link from "next/link";
import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { errorMessage } from "@/lib/api-client";

import { useRaceHistory } from "../api";
import { OUTCOME_LABELS, ordinal } from "../lib/race";

const TYPE_LABELS = {
  QUICK: "Quick",
  PRIVATE: "Private",
  RANKED: "Ranked",
  TOURNAMENT: "Tournament",
} as const;

/** The signed-in user's finished races, newest first. */
export function RaceHistory() {
  const [page, setPage] = useState(1);
  const history = useRaceHistory(page);

  if (history.isPending) return <Spinner />;
  if (history.error) return <Alert tone="error">{errorMessage(history.error)}</Alert>;
  const { items, pagination } = history.data;
  if (items.length === 0) {
    return (
      <p className="text-sm text-fg-muted">
        No finished races yet.{" "}
        <Link href="/race" className="text-accent hover:underline">
          Start one
        </Link>
        .
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <table className="w-full text-sm">
        <thead className="text-xs text-fg-muted">
          <tr>
            <th className="py-2 text-start font-medium">Date</th>
            <th className="py-2 text-start font-medium">Race</th>
            <th className="py-2 text-end font-medium">Place</th>
            <th className="py-2 text-end font-medium">WPM</th>
            <th className="py-2 text-end font-medium">Accuracy</th>
            <th className="py-2 ps-6 text-start font-medium">Winner</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {items.map((item) => (
            <tr key={item.competitionId}>
              <td className="py-2">
                <Link href={`/race/results/${item.competitionId}`} className="hover:text-accent">
                  {new Date(item.endedAt).toLocaleString()}
                </Link>
              </td>
              <td className="py-2 text-fg-muted">
                {TYPE_LABELS[item.type]} · {item.players}{" "}
                {item.players === 1 ? "player" : "players"}
              </td>
              <td className="py-2 text-end font-medium tabular-nums">
                {item.place === null
                  ? item.status === "JOINED"
                    ? "–"
                    : OUTCOME_LABELS[item.status]
                  : ordinal(item.place)}
              </td>
              <td className="py-2 text-end tabular-nums">
                {item.wpm === null ? "–" : Math.round(item.wpm)}
              </td>
              <td className="py-2 text-end tabular-nums">
                {item.accuracy === null ? "–" : `${item.accuracy.toFixed(1)}%`}
              </td>
              <td className="py-2 ps-6">{item.winner ?? "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {pagination.totalPages > 1 && (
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
            Page {page} of {pagination.totalPages}
          </span>
          <Button
            variant="secondary"
            disabled={page >= pagination.totalPages}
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
