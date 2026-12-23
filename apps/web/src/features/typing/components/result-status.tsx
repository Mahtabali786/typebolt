"use client";

import type {
  ChallengeOutcome,
  ContestOutcome,
  LessonOutcome,
  PracticeOutcome,
  SubmittedTest,
} from "@typinglab/shared";
import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { EarnedRewards } from "@/features/achievements/components/reward-reveal";
import { criteriaText, PERIOD_LABEL } from "@/features/challenges/lib/format";
import { errorMessage } from "@/lib/api-client";
import { track } from "@/lib/track";

import { useShareResult, useUnshareResult } from "../api/results";
import type { SavingState } from "../hooks/use-result-saving";

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

function PersonalBest({ submission }: { submission: SubmittedTest }) {
  const { personalBest, result, integrity } = submission;
  if (integrity.status === "FLAGGED") {
    return (
      <p className="text-sm text-warning">
        Saved, but not counted for records: the result was flagged for review (
        {integrity.flags.join(", ").toLowerCase().replaceAll("_", " ")}).
      </p>
    );
  }
  if (!personalBest.comparable) {
    return (
      <p className="text-sm text-fg-muted">
        Saved. Custom texts are not compared for personal bests.
      </p>
    );
  }
  if (personalBest.isNew) {
    const gain = personalBest.previous ? result.wpm - personalBest.previous.wpm : null;
    return (
      <p className="inline-flex flex-wrap items-center gap-2 text-sm">
        <span className="rounded-full bg-accent-soft px-2.5 py-0.5 font-medium text-accent">
          New personal best
        </span>
        <span className="text-fg-muted">
          {gain === null
            ? "Your first result for this test setup."
            : `${gain.toFixed(1)} wpm above your previous record (${String(Math.round(personalBest.previous?.wpm ?? 0))}).`}
        </span>
      </p>
    );
  }
  const previous = personalBest.previous;
  if (!previous) return null;
  const gap = previous.wpm - result.wpm;
  return (
    <p className="text-sm text-fg-muted">
      Personal best for this setup:{" "}
      <span className="font-semibold text-fg">{Math.round(previous.wpm)} wpm</span> at{" "}
      {previous.accuracy.toFixed(1)}% ({formatDate(previous.achievedAt)}) —{" "}
      {gap < 0.5 ? "you matched it" : `${gap.toFixed(1)} wpm to go`}.
    </p>
  );
}

/** The verdict on a practice drill against the targets it was generated with. */
export function PracticeVerdict({ outcome }: { outcome: PracticeOutcome }) {
  const { targets } = outcome;
  const goal = [
    `${targets.accuracy.toFixed(1)}% accuracy`,
    ...(targets.wpm === null ? [] : [`${String(targets.wpm)} wpm`]),
  ].join(" and ");
  return (
    <p className="inline-flex flex-wrap items-center gap-2 text-sm">
      <span
        className={
          outcome.passed
            ? "rounded-full bg-success/15 px-2.5 py-0.5 font-medium text-success"
            : "rounded-full bg-warning/15 px-2.5 py-0.5 font-medium text-warning"
        }
      >
        {outcome.passed ? "Drill passed" : "Not yet"}
      </span>
      <span className="text-fg-muted">
        Level {outcome.level} target: {goal}.{" "}
        {outcome.passed
          ? "Two passes in a row move you up a level."
          : "Two misses in a row ease the level; slow down and aim for clean runs."}
      </span>
    </p>
  );
}

/** The verdict on a lesson exercise and what it did to the lesson. */
function LessonVerdict({ outcome }: { outcome: LessonOutcome }) {
  const { targets } = outcome;
  const goal = [
    ...(targets.accuracy === null ? [] : [`${targets.accuracy.toFixed(0)}% accuracy`]),
    ...(targets.wpm === null ? [] : [`${String(targets.wpm)} wpm`]),
  ].join(" and ");
  return (
    <p className="inline-flex flex-wrap items-center gap-2 text-sm">
      <span
        className={
          outcome.passed
            ? "rounded-full bg-success/15 px-2.5 py-0.5 font-medium text-success"
            : "rounded-full bg-warning/15 px-2.5 py-0.5 font-medium text-warning"
        }
      >
        {outcome.passed ? "Exercise passed" : "Not yet"}
      </span>
      <span className="text-fg-muted">
        {goal ? `Target: ${goal}. ` : ""}
        {outcome.lessonCompleted
          ? "Lesson complete: the next lesson is unlocked."
          : outcome.passed
            ? "Pass every exercise to complete the lesson."
            : "Slow down a little and aim for a clean run."}
      </span>
    </p>
  );
}

/** What a try did to the player's standing in a typing competition. */
function ContestVerdict({ outcome }: { outcome: ContestOutcome }) {
  return (
    <p className="inline-flex flex-wrap items-center gap-2 text-sm">
      <span
        className={
          outcome.improved
            ? "rounded-full bg-success/15 px-2.5 py-0.5 font-medium text-success"
            : "rounded-full bg-surface-muted px-2.5 py-0.5 font-medium text-fg-muted"
        }
      >
        {!outcome.counted ? "Not counted" : outcome.improved ? "New best" : "Counted"}
      </span>
      <span className="text-fg-muted">
        {!outcome.counted
          ? "The competition had ended, or the result couldn't be verified."
          : outcome.rank !== null && outcome.bestWpm !== null
            ? `You're #${String(outcome.rank)} with ${String(Math.round(outcome.bestWpm))} wpm. Only your best try counts.`
            : "Only your best try counts."}
      </span>
    </p>
  );
}

/** The verdict on a daily or weekly challenge and the XP it paid. */
function ChallengeVerdict({ outcome }: { outcome: ChallengeOutcome }) {
  return (
    <p className="inline-flex flex-wrap items-center gap-2 text-sm">
      <span
        className={
          outcome.passed
            ? "rounded-full bg-success/15 px-2.5 py-0.5 font-medium text-success"
            : "rounded-full bg-warning/15 px-2.5 py-0.5 font-medium text-warning"
        }
      >
        {outcome.passed ? "Challenge passed" : "Not yet"}
      </span>
      <span className="text-fg-muted">
        {PERIOD_LABEL[outcome.period]} goal: {criteriaText(outcome.criteria)}.{" "}
        {outcome.xpAwarded > 0
          ? `+${String(outcome.xpAwarded)} XP.`
          : outcome.passed
            ? "You already earned this challenge's XP."
            : "Try again while the challenge runs."}
      </span>
    </p>
  );
}

export function ShareButton({
  attemptId,
  compact = false,
}: {
  attemptId: string;
  /** A small button, for the row under the result's actions. */
  compact?: boolean;
}) {
  const share = useShareResult();
  const unshare = useUnshareResult();
  const [copied, setCopied] = useState(false);
  const shared = share.isSuccess && !unshare.isSuccess;
  const url = typeof window === "undefined" ? "" : `${window.location.origin}/r/${attemptId}`;

  if (!shared) {
    return (
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Button
          variant="secondary"
          className={compact ? "h-8 text-xs" : undefined}
          pending={share.isPending}
          onClick={() => {
            unshare.reset();
            share.mutate(attemptId, {
              onSuccess: () => {
                track("result_shared", { via: "link" });
                void navigator.clipboard.writeText(url).then(() => {
                  setCopied(true);
                });
              },
            });
          }}
        >
          Share result card
        </Button>
        {share.isError && <span className="text-error">{errorMessage(share.error)}</span>}
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-success">{copied ? "Public link copied:" : "Public link:"}</span>
      <Link href={`/r/${attemptId}`} className="text-xs text-accent underline underline-offset-4">
        /r/{attemptId.slice(0, 8)}…
      </Link>
      <Button
        variant="ghost"
        className="h-8 text-xs"
        pending={unshare.isPending}
        onClick={() => {
          unshare.mutate(attemptId);
        }}
      >
        Make private
      </Button>
      {unshare.isError && <span className="text-error">{errorMessage(unshare.error)}</span>}
    </div>
  );
}

/**
 * One line on the save while there is no level to show: a visitor's invitation, saving,
 * an error, or a lost confirmation. Null once saved (the level panel takes its place).
 */
export function SavingNote({ saving }: { saving: SavingState }) {
  return saving.status === "saved" ? null : <ResultStatus saving={saving} />;
}

/**
 * What a saved result brought, under the result's actions: the verdict of a drill, lesson,
 * challenge or contest, a flagged or custom-text notice, and achievements. The personal
 * best, sharing and XP have their own places on the result.
 */
export function SavedDetails({ saving }: { saving: SavingState }) {
  if (saving.status !== "saved") return null;
  const { submission } = saving;
  const verified = submission.integrity.status === "VERIFIED";
  const verdict =
    submission.practice && verified ? (
      <PracticeVerdict outcome={submission.practice} />
    ) : submission.lesson && verified ? (
      <LessonVerdict outcome={submission.lesson} />
    ) : submission.challenge && verified ? (
      <ChallengeVerdict outcome={submission.challenge} />
    ) : submission.contest ? (
      <ContestVerdict outcome={submission.contest} />
    ) : !verified || !submission.personalBest.comparable ? (
      <PersonalBest submission={submission} />
    ) : null;
  return (
    <div className="flex flex-col gap-3 empty:hidden" aria-live="polite">
      {verdict}
      <EarnedRewards
        key={submission.attemptId}
        achievements={submission.achievements}
        progression={submission.progression}
        hideLevel
      />
    </div>
  );
}

/** Whether and how the result was saved, the personal-best comparison, and sharing. */
export function ResultStatus({ saving }: { saving: SavingState }) {
  switch (saving.status) {
    case "guest":
      return (
        <p className="text-sm text-fg-muted">
          <Link href="/signup?next=/" className="font-medium text-accent hover:underline">
            Create an account
          </Link>{" "}
          to keep this result and your recent tests, and follow your progress.
        </p>
      );
    case "pending":
    case "saving":
      return (
        <p className="inline-flex items-center gap-2 text-sm text-fg-muted" aria-live="polite">
          <Spinner className="size-3" /> Saving and verifying your result…
        </p>
      );
    case "error":
      return (
        <p className="text-sm text-error" role="alert">
          Not saved: {saving.message}
        </p>
      );
    case "saved-unconfirmed":
      return (
        <p className="text-sm text-fg-muted" aria-live="polite">
          Saved. The confirmation was lost on the way back; the result is in your history.
        </p>
      );
    case "saved":
      return (
        <div className="flex flex-col gap-3" aria-live="polite">
          {saving.submission.practice && saving.submission.integrity.status === "VERIFIED" ? (
            <PracticeVerdict outcome={saving.submission.practice} />
          ) : saving.submission.lesson && saving.submission.integrity.status === "VERIFIED" ? (
            <LessonVerdict outcome={saving.submission.lesson} />
          ) : saving.submission.challenge && saving.submission.integrity.status === "VERIFIED" ? (
            <ChallengeVerdict outcome={saving.submission.challenge} />
          ) : saving.submission.contest ? (
            <ContestVerdict outcome={saving.submission.contest} />
          ) : (
            <PersonalBest submission={saving.submission} />
          )}
          <EarnedRewards
            key={saving.submission.attemptId}
            achievements={saving.submission.achievements}
            progression={saving.submission.progression}
          />
          {/* Drills and lessons are exercises, not results to show off. */}
          {saving.submission.integrity.status === "VERIFIED" &&
            !saving.submission.practice &&
            !saving.submission.lesson && <ShareButton attemptId={saving.submission.attemptId} />}
        </div>
      );
  }
}
