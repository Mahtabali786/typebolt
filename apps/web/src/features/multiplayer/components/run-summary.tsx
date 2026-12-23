"use client";

import type { TypingResult } from "@typinglab/shared";
import type { ReactNode } from "react";

import { Spinner } from "@/components/ui/spinner";
import { shortTime } from "@/lib/clock";
import type { SavingState } from "@/features/typing/hooks/use-result-saving";

/**
 * The player's own run, shown the moment they finish a race: speed, accuracy and time from
 * their own replay, with how the server's scoring is going below. The race's results page
 * replaces it as soon as the server has the result (usually within a second), so the player
 * never waits on a blank "scoring" line, even if the connection drops or the server restarts.
 */
export function RunSummary({
  result,
  saving,
  note,
}: {
  result: TypingResult;
  saving: SavingState;
  /** Shown instead of the scoring status (e.g. the race was interrupted). */
  note?: ReactNode;
}) {
  const scored = saving.status === "saved" ? saving.submission.result : null;
  const wpm = Math.round(scored?.wpm ?? result.wpm);
  const accuracy = scored?.accuracy ?? result.accuracy;
  const stats = [
    { label: "Speed", value: String(wpm), unit: "wpm" },
    { label: "Accuracy", value: accuracy.toFixed(0), unit: "%" },
    { label: "Time", value: shortTime(result.durationMs / 1000), unit: "" },
  ];
  return (
    <section
      aria-label="Your run"
      className="flex flex-col gap-4 rounded-(--radius-card) border border-border bg-surface p-5"
    >
      <h2 className="text-lg font-semibold">You finished the race</h2>
      <dl className="grid grid-cols-3 gap-3">
        {stats.map((stat) => (
          <div key={stat.label} className="flex flex-col gap-1 rounded-lg bg-bg/60 px-4 py-3">
            <dt className="text-xs tracking-wide text-fg-muted uppercase">{stat.label}</dt>
            <dd className="text-2xl font-semibold tabular-nums">
              {stat.value}
              {stat.unit && <span className="ms-1 text-sm text-fg-muted">{stat.unit}</span>}
            </dd>
          </div>
        ))}
      </dl>
      <div className="text-sm text-fg-muted">{note ?? <ScoringStatus saving={saving} />}</div>
    </section>
  );
}

function ScoringStatus({ saving }: { saving: SavingState }) {
  switch (saving.status) {
    case "error":
      return (
        <span className="text-error">
          Your run couldn&apos;t be scored: {saving.message} It won&apos;t be ranked.
        </span>
      );
    case "saved":
    case "saved-unconfirmed":
      return <span>Scored. Your place appears in a moment…</span>;
    case "guest":
      return <span>Your place appears in a moment…</span>;
    default:
      return (
        <span className="inline-flex items-center gap-2">
          <Spinner /> Scoring your run…
        </span>
      );
  }
}
