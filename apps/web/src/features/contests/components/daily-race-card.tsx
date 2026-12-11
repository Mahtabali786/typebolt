"use client";

import { LANGUAGES, type LanguageCode } from "@typinglab/shared";
import Link from "next/link";
import { useEffect, useState } from "react";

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

/** "2 d 5 h", "5 h 12 min" or "12 min" left. */
function timeLeft(endsAt: string, now: number): string {
  const minutes = Math.max(0, Math.floor((Date.parse(endsAt) - now) / 60_000));
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days > 0) return `${String(days)} d ${String(hours % 24)} h`;
  return hours > 0 ? `${String(hours)} h ${String(minutes % 60)} min` : `${String(minutes)} min`;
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
      className="group flex flex-wrap items-center justify-between gap-4 rounded-(--radius-card) border border-accent/40 bg-accent-soft/50 px-5 py-4 transition-colors hover:border-accent"
    >
      <span className="flex items-center gap-4">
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
        <span className="flex flex-col gap-0.5">
          <span className="font-semibold">
            {weekly ? "Weekly cup" : "Daily race"} · {LANGUAGES[language].name}
          </span>
          <span className="text-sm text-fg-muted">
            {weekly ? "Best result of the week wins" : "Same text for everyone today"} ·{" "}
            {contest.participants === 0
              ? "be the first to set a time"
              : `${String(contest.participants)} ${contest.participants === 1 ? "typist" : "typists"}`}
            {contest.leader && (
              <>
                {" "}
                · leader {contest.leader.displayName}, {Math.round(contest.leader.wpm)} wpm
              </>
            )}{" "}
            · ends in {timeLeft(contest.endsAt, now)}
          </span>
        </span>
      </span>
      <span className="rounded-full bg-accent px-4 py-1.5 text-sm font-semibold text-accent-fg transition-transform group-hover:scale-105">
        {weekly ? "Enter the cup" : "Play today’s race"}
      </span>
    </Link>
  );
}
