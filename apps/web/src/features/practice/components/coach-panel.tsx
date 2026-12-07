"use client";

import { PRACTICE_MODE_INFO, type CoachNotice, type PracticeMode } from "@typinglab/shared";

import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/api-client";

import { useCoachReport, useRefreshCoach } from "../api";

const NOTICE: Record<CoachNotice, string> = {
  "ai-disabled":
    "The AI coach isn't enabled on this server, so this advice comes from the built-in coach.",
  "daily-limit": "You've used today's AI coach requests. This advice is from the built-in coach.",
  "ai-unavailable": "The AI coach couldn't be reached just now, so the built-in coach answered.",
  "not-enough-data": "Complete a few more tests for a personalised assessment.",
  unchanged: "Nothing has changed since your last AI review — take a test or a drill first.",
};

const formatTime = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });

/**
 * The typing coach. Shows the verified numbers the advice is based on next to the advice,
 * and makes clear whether the built-in coach or the AI coach wrote it.
 */
export function CoachPanel({
  onPractise,
  busy,
}: {
  onPractise: (mode: PracticeMode) => void;
  busy: boolean;
}) {
  const report = useCoachReport();
  const refresh = useRefreshCoach();

  if (report.isPending) {
    return (
      <div
        className="h-64 animate-pulse rounded-(--radius-card) bg-surface-muted"
        aria-hidden="true"
      />
    );
  }
  if (report.isError) {
    return (
      <p className="text-sm text-error">
        Couldn&apos;t load your coach: {errorMessage(report.error)}
      </p>
    );
  }

  const { advice, source, summary, ai, notice, generatedAt } = report.data;
  const canAsk = ai.enabled && ai.remainingToday > 0 && summary.tests >= 3;

  return (
    <section
      aria-labelledby="coach-heading"
      className="rounded-(--radius-card) border border-border bg-surface p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="coach-heading" className="text-base font-semibold">
            Your typing coach
          </h2>
          <p className="mt-0.5 text-xs text-fg-muted">
            <span
              className={
                source === "ai"
                  ? "rounded-full bg-accent-soft px-2 py-0.5 font-medium text-accent"
                  : "rounded-full bg-surface-muted px-2 py-0.5 font-medium"
              }
            >
              {source === "ai" ? "AI coach" : "Built-in coach"}
            </span>{" "}
            · {formatTime(generatedAt)}
          </p>
        </div>
        {ai.enabled && (
          <div className="flex flex-col items-end gap-1">
            <Button
              variant="secondary"
              className="h-8 text-xs"
              pending={refresh.isPending}
              disabled={!canAsk}
              onClick={() => {
                refresh.mutate();
              }}
            >
              Ask the AI coach
            </Button>
            <span className="text-xs text-fg-muted">
              {ai.remainingToday} of {ai.dailyLimit} left today
            </span>
          </div>
        )}
      </div>

      {notice && <p className="mt-3 text-xs text-fg-muted">{NOTICE[notice]}</p>}
      {refresh.isError && <p className="mt-3 text-xs text-error">{errorMessage(refresh.error)}</p>}

      <p className="mt-4 text-sm leading-relaxed">{advice.assessment}</p>

      {/* Verified numbers, computed by the platform: the coach can't change them. */}
      {summary.tests > 0 && (
        <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2 border-y border-border py-3 text-sm">
          <div>
            <dt className="text-xs text-fg-muted">Tests analysed</dt>
            <dd className="font-semibold tabular-nums">{summary.tests}</dd>
          </div>
          {summary.averages.wpm !== null && (
            <div>
              <dt className="text-xs text-fg-muted">Average speed</dt>
              <dd className="font-semibold tabular-nums">{summary.averages.wpm.toFixed(0)} wpm</dd>
            </div>
          )}
          {summary.averages.accuracy !== null && (
            <div>
              <dt className="text-xs text-fg-muted">Accuracy</dt>
              <dd className="font-semibold tabular-nums">
                {summary.averages.accuracy.toFixed(1)}%
              </dd>
            </div>
          )}
          {summary.averages.consistency !== null && (
            <div>
              <dt className="text-xs text-fg-muted">Consistency</dt>
              <dd className="font-semibold tabular-nums">
                {summary.averages.consistency.toFixed(0)}%
              </dd>
            </div>
          )}
          <p className="basis-full text-xs text-fg-subtle">
            Verified statistics from your saved results.
          </p>
        </dl>
      )}

      <div className="mt-5 grid gap-6 md:grid-cols-2">
        {advice.weaknesses.length > 0 && (
          <div>
            <h3 className="mb-2 text-xs font-medium text-fg-muted">Main weaknesses</h3>
            <ul className="flex flex-col gap-2 text-sm">
              {advice.weaknesses.map((weakness) => (
                <li key={weakness.title + weakness.detail}>
                  <span className="font-medium">{weakness.title}.</span>{" "}
                  <span className="text-fg-muted">{weakness.detail}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div>
          <h3 className="mb-2 text-xs font-medium text-fg-muted">Recommendations</h3>
          <ul className="flex list-disc flex-col gap-1.5 ps-4 text-sm marker:text-fg-subtle">
            {advice.recommendations.map((recommendation) => (
              <li key={recommendation}>{recommendation}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <div>
          <h3 className="mb-2 text-xs font-medium text-fg-muted">Your plan</h3>
          <ol className="flex flex-col divide-y divide-border text-sm">
            {advice.plan.map((day) => (
              <li key={day.day} className="flex items-center justify-between gap-3 py-1.5">
                <span>
                  <span className="text-fg-muted">Day {day.day}</span> · {day.focus}
                </span>
                <span className="text-xs text-fg-muted tabular-nums">{day.minutes} min</span>
              </li>
            ))}
          </ol>
        </div>
        <div>
          <h3 className="mb-2 text-xs font-medium text-fg-muted">Exercises for you</h3>
          <ul className="flex flex-col gap-2">
            {advice.exercises.map((exercise) => (
              <li
                key={exercise.mode + exercise.title}
                className="flex items-center justify-between gap-3 rounded-lg border border-border p-3"
              >
                <div className="text-sm">
                  <p className="font-medium">{exercise.title}</p>
                  <p className="text-xs text-fg-muted">{exercise.reason}</p>
                </div>
                <Button
                  className="h-8 shrink-0 text-xs"
                  disabled={busy}
                  aria-label={`Start ${PRACTICE_MODE_INFO[exercise.mode].title} drill`}
                  onClick={() => {
                    onPractise(exercise.mode);
                  }}
                >
                  Start
                </Button>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <p className="mt-6 rounded-lg bg-surface-muted px-4 py-3 text-sm">{advice.encouragement}</p>
    </section>
  );
}
