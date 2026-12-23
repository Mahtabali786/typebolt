"use client";

import type { ChallengeSession } from "@typinglab/shared";
import Link from "next/link";
import { useCallback, useState } from "react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/api";
import { IssuedTestRunner } from "@/features/typing/components/issued-test-runner";
import { errorMessage } from "@/lib/api-client";

import { useStartChallenge } from "../api";
import { criteriaText, PERIOD_LABEL } from "../lib/format";
import { ChallengeCards } from "./challenge-cards";

/** Plays a started challenge; the submission response carries the verdict. */
function ChallengeRunner({
  session,
  onNext,
  onExit,
  starting,
}: {
  session: ChallengeSession;
  onNext: () => void;
  onExit: () => void;
  starting: boolean;
}) {
  const { challenge } = session;
  const next = useCallback(() => {
    if (!starting) onNext();
  }, [starting, onNext]);
  return (
    <IssuedTestRunner
      test={session}
      label={challenge.title}
      onNext={next}
      nextLabel={starting ? "Preparing…" : "Try again"}
      inputLabel="Type the challenge text shown"
      header={
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium tracking-wide text-accent uppercase">
              {PERIOD_LABEL[challenge.period]}
            </p>
            <h2 className="text-xl font-semibold">{challenge.title}</h2>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <div className="text-end">
              <p className="text-xs text-fg-muted">Goal</p>
              <p className="font-semibold tabular-nums">{criteriaText(challenge.criteria)}</p>
            </div>
            <Button variant="ghost" className="h-8 px-2.5 text-xs" onClick={onExit}>
              ← Back to challenges
            </Button>
          </div>
        </div>
      }
    />
  );
}

/** The running challenges; signed-in players can take them (and retake them) here. */
export function ChallengesView() {
  const { isAuthenticated } = useAuth();
  const start = useStartChallenge();
  const [session, setSession] = useState<ChallengeSession | null>(null);

  const play = (id: string) => {
    start.mutate(id, { onSuccess: setSession });
  };

  if (session) {
    return (
      <ChallengeRunner
        key={session.attemptId}
        session={session}
        starting={start.isPending}
        onNext={() => {
          play(session.challenge.id);
        }}
        onExit={() => {
          setSession(null);
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">Typing challenges</h1>
        <p className="mt-1 text-fg-muted">
          A new challenge every day and every week (UTC). Reach the goal with a verified result to
          earn the XP — once per challenge, but you can retry as often as you like.
        </p>
      </header>
      {start.isError && (
        <p className="text-sm text-error" role="alert">
          {errorMessage(start.error)}
        </p>
      )}
      <ChallengeCards
        empty={<p className="text-fg-muted">No challenges are running right now.</p>}
        action={(challenge) =>
          isAuthenticated ? (
            <Button
              pending={start.isPending && start.variables === challenge.id}
              disabled={start.isPending}
              onClick={() => {
                play(challenge.id);
              }}
            >
              {challenge.progress?.attempted ? "Try again" : "Start challenge"}
            </Button>
          ) : (
            <Link
              href="/login?next=/challenges"
              className="text-sm font-medium text-accent hover:underline"
            >
              Sign in to take it
            </Link>
          )
        }
      />
    </div>
  );
}
