"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { shortDuration, StatChip } from "@/components/ui/stat-chip";

import { useWeeklyTournament } from "../api";

/** A tick every 30 s, so "starts in" stays current. */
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

/** The weekly tournament in brief: entrants, when it starts (or the winner), enter or follow. */
export function TournamentCard() {
  const { data } = useWeeklyTournament();
  const now = useNow();
  if (!data) return null;
  const live = data.status === "IN_PROGRESS";
  const done = data.status === "COMPLETED" || data.status === "CANCELLED";
  return (
    <Link
      href={`/tournaments/${data.slug}`}
      className="group flex items-center justify-between gap-4 rounded-(--radius-card) border border-border bg-surface px-5 py-4 transition-colors hover:border-accent"
    >
      <span className="flex min-w-0 flex-1 items-center gap-4">
        <span
          aria-hidden="true"
          className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-surface-muted text-xl"
        >
          ⚔️
        </span>
        <span className="flex min-w-0 flex-col gap-1.5">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span
              className="font-semibold"
              title="One-on-one knockout: the winner of each race goes through"
            >
              {data.name}
            </span>
            {live ? (
              <StatChip icon="live" label="Status" strong>
                Live now
              </StatChip>
            ) : done ? (
              <StatChip icon="crown" label="Winner" strong={data.champion !== null}>
                {data.champion ? data.champion.displayName : "Cancelled"}
              </StatChip>
            ) : (
              <StatChip icon="clock" label="Starts in">
                {shortDuration(data.startsAt, now)}
              </StatChip>
            )}
          </span>
          <span className="flex flex-wrap items-center gap-1.5">
            <StatChip icon="people" label="Typists entered">
              {data.registered.length}/{data.maxPlayers}
            </StatChip>
          </span>
        </span>
      </span>
      <span className="shrink-0 rounded-full border border-border px-4 py-1.5 text-sm font-semibold transition-colors group-hover:border-accent group-hover:text-accent">
        {live ? "Follow" : done ? "Bracket" : data.joined ? "You're in ✓" : "Enter"}
      </span>
    </Link>
  );
}
