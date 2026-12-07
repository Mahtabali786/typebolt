"use client";

import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { ButtonLink } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/features/auth/api";
import { errorMessage } from "@/lib/api-client";
import { cx } from "@/lib/cx";

import { useRaceResult } from "../api";
import { OUTCOME_LABELS, ordinal } from "../lib/race";

/** A finished race's stored standings (participants only). */
export function RaceResultView({ competitionId }: { competitionId: string }) {
  const { user } = useAuth();
  const result = useRaceResult(competitionId);

  if (result.isPending) return <Spinner />;
  if (result.error) return <Alert tone="error">{errorMessage(result.error)}</Alert>;
  const race = result.data;
  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Race results</h1>
        <p className="text-sm text-fg-muted">
          {race.status === "COMPLETED"
            ? `Finished ${race.endedAt ? new Date(race.endedAt).toLocaleString() : ""}`
            : race.status === "CANCELLED"
              ? "This race was cancelled."
              : "This race hasn't finished."}
        </p>
      </header>
      <ol className="flex flex-col gap-2">
        {race.participants.map((participant) => (
          <li
            key={participant.username}
            className={cx(
              "flex items-center gap-4 rounded-lg border border-border bg-surface px-4 py-3",
              participant.username === user?.username && "border-accent/50",
            )}
          >
            <span className="w-10 text-lg font-semibold tabular-nums">
              {participant.place ? ordinal(participant.place) : "–"}
            </span>
            <Avatar name={participant.displayName} url={participant.avatarUrl} size="sm" />
            <span className="flex-1 font-medium">{participant.displayName}</span>
            <span className="text-sm tabular-nums">
              {participant.wpm === null ? "–" : `${String(Math.round(participant.wpm))} wpm`}
            </span>
            <span className="w-16 text-end text-sm text-fg-muted tabular-nums">
              {participant.accuracy === null ? "" : `${participant.accuracy.toFixed(1)}%`}
            </span>
            <span className="w-28 text-end text-xs text-fg-muted">
              {participant.wpm !== null && !participant.verified
                ? "Not verified"
                : participant.status === "JOINED"
                  ? ""
                  : OUTCOME_LABELS[participant.status]}
            </span>
          </li>
        ))}
      </ol>
      <div className="flex gap-3">
        <ButtonLink href="/race">New race</ButtonLink>
        <ButtonLink href="/race/history" variant="secondary">
          Race history
        </ButtonLink>
      </div>
    </div>
  );
}
