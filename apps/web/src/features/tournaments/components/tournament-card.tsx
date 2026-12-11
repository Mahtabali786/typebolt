"use client";

import Link from "next/link";

import { useWeeklyTournament } from "../api";
import { startsIn } from "../lib/time";

/** The weekly tournament in brief: when, how many are in, and a link to enter or follow. */
export function TournamentCard() {
  const { data } = useWeeklyTournament();
  if (!data) return null;
  const live = data.status === "IN_PROGRESS";
  const done = data.status === "COMPLETED" || data.status === "CANCELLED";
  return (
    <Link
      href={`/tournaments/${data.slug}`}
      className="group flex flex-wrap items-center justify-between gap-4 rounded-(--radius-card) border border-border bg-surface px-5 py-4 transition-colors hover:border-accent"
    >
      <span className="flex items-center gap-4">
        <span
          aria-hidden="true"
          className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-surface-muted text-xl"
        >
          ⚔️
        </span>
        <span className="flex flex-col gap-0.5">
          <span className="font-semibold">{data.name}</span>
          <span className="text-sm text-fg-muted">
            One-on-one knockout ·{" "}
            {live
              ? "under way now"
              : done
                ? data.champion
                  ? `won by ${data.champion.displayName}`
                  : "cancelled"
                : `starts ${startsIn(data.startsAt)}`}{" "}
            · {data.registered.length}/{data.maxPlayers} typists
          </span>
        </span>
      </span>
      <span className="rounded-full border border-border px-4 py-1.5 text-sm font-semibold transition-colors group-hover:border-accent group-hover:text-accent">
        {live
          ? "Follow the bracket"
          : done
            ? "See the bracket"
            : data.joined
              ? "You're in ✓"
              : "Enter"}
      </span>
    </Link>
  );
}
