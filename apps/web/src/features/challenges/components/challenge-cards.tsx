"use client";

import type { CurrentChallenge } from "@typinglab/shared";
import type { ReactNode } from "react";

import { Spinner } from "@/components/ui/spinner";
import { errorMessage } from "@/lib/api-client";

import { useCurrentChallenges } from "../api";
import { ChallengeCard } from "./challenge-card";

/** Today's daily and this week's weekly challenge, each with an action. */
export function ChallengeCards({
  action,
  empty,
}: {
  action: (challenge: CurrentChallenge) => ReactNode;
  /** Shown when neither challenge is scheduled; nothing by default. */
  empty?: ReactNode;
}) {
  const current = useCurrentChallenges();
  if (current.isPending) {
    return (
      <p className="flex items-center gap-2 text-sm text-fg-muted" aria-live="polite">
        <Spinner className="size-3" /> Loading challenges…
      </p>
    );
  }
  if (current.isError) {
    return <p className="text-sm text-error">{errorMessage(current.error)}</p>;
  }
  const challenges = [current.data.daily, current.data.weekly].filter(
    (challenge): challenge is CurrentChallenge => challenge !== null,
  );
  if (challenges.length === 0) return empty ?? null;
  return (
    <div className="grid gap-5 md:grid-cols-2">
      {challenges.map((challenge) => (
        <ChallengeCard key={challenge.id} challenge={challenge} action={action(challenge)} />
      ))}
    </div>
  );
}
