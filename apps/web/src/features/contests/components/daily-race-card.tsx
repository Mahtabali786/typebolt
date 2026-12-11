"use client";

import { LANGUAGES, type LanguageCode } from "@typinglab/shared";
import Link from "next/link";
import { useEffect, useState } from "react";

import { shortDuration, StatChip } from "@/components/ui/stat-chip";

import { useScheduledContest } from "../api";

/** A tick every 30 s, so "ends in" stays current. */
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

/**
 * Today's daily race (or this week's cup) in a language: one text for everyone, best
 * result ranked, a new one at midnight UTC (or Monday). Links to its competition page,
 * where it's played and shared.
 */
export function DailyRaceCard({
  language,
  kind = "daily",
}: {
  language: LanguageCode;
  kind?: "daily" | "weekly";
}) {
  const weekly = kind === "weekly";
  const scheduled = useScheduledContest(kind, language);
  const now = useNow();
  const contest = scheduled.data;
  if (!contest) return null;
  const start = new Date(contest.startsAt);
  const day = start.toLocaleDateString(undefined, { day: "numeric", timeZone: "UTC" });
  const month = start.toLocaleDateString(undefined, { month: "short", timeZone: "UTC" });
  return (
    <Link
      href={`/competitions/${contest.code}`}
      className="group flex items-center justify-between gap-4 rounded-(--radius-card) border border-accent/40 bg-accent-soft/50 px-5 py-4 transition-colors hover:border-accent"
    >
      <span className="flex min-w-0 flex-1 items-center gap-4">
        <span
          aria-hidden="true"
          className="flex size-11 shrink-0 flex-col items-center justify-center rounded-xl bg-accent leading-none text-accent-fg"
        >
          {weekly ? (
            <span className="text-xl">🏆</span>
          ) : (
            <>
              <span className="text-[10px] font-semibold uppercase">{month}</span>
              <span className="text-lg font-black">{day}</span>
            </>
          )}
        </span>
        <span className="flex min-w-0 flex-col gap-1.5">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span
              className="font-semibold"
              title={weekly ? "Best result of the week wins" : "Same text for everyone today"}
            >
              {weekly ? "Weekly cup" : "Daily race"} · {LANGUAGES[language].name}
            </span>
            <StatChip icon="clock" label="Ends in">
              {shortDuration(contest.endsAt, now)}
            </StatChip>
          </span>
          <span className="flex flex-wrap items-center gap-1.5">
            <StatChip icon="people" label="Typists">
              {contest.participants}
            </StatChip>
            {contest.finished > 0 && (
              <StatChip icon="tries" label="Tries">
                {contest.finished}
              </StatChip>
            )}
            {contest.leader ? (
              <StatChip icon="crown" label="Leader" strong>
                {contest.leader.displayName} · {Math.round(contest.leader.wpm)} wpm
              </StatChip>
            ) : (
              <StatChip icon="crown" label="Leader">
                No time yet
              </StatChip>
            )}
          </span>
        </span>
      </span>
      <span className="shrink-0 rounded-full bg-accent px-4 py-1.5 text-sm font-semibold text-accent-fg transition-transform group-hover:scale-105">
        {weekly ? "Enter" : "Play"}
      </span>
    </Link>
  );
}
