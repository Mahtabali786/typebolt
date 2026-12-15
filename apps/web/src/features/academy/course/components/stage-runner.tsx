"use client";

import {
  buildExerciseSetup,
  drillPassed,
  lessonExerciseConfigSchema,
  stageTargets,
  type CourseLesson,
  type IssuedTest,
  type KeyStat,
  type TypingResult,
} from "@typinglab/shared";
import { useEffect, useMemo, useRef, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { IssuedTestRunner } from "@/features/typing/components/issued-test-runner";
import type { SavingState } from "@/features/typing/hooks/use-result-saving";
import type { TypingSession } from "@/features/typing/lib/typing-session";
import { errorMessage } from "@/lib/api-client";
import { cx } from "@/lib/cx";

import { useStartExercise } from "../../api";
import { recordLocalRun } from "../lib/course-store";
import { KeyboardHands } from "./keyboard-hands";

export interface StageOutcome {
  stage: number;
  wpm: number;
  accuracy: number;
  passed: boolean;
  /** Keys typed in the run, by expected character. */
  keyStats: Record<string, KeyStat>;
  /** The server says this run completed the lesson. */
  lessonCompleted: boolean;
}

/** A visitor's run, built in the browser from the same generator the server uses. */
function localTest(lesson: CourseLesson, stageIndex: number): IssuedTest {
  const stage = lesson.practice[stageIndex];
  const seed = Math.floor(Math.random() * 2 ** 31);
  const config = lessonExerciseConfigSchema.parse({
    source: "course",
    lesson: lesson.slug,
    stage: stageIndex,
    stopOnError: stage?.stopOnError ?? false,
    noBackspace: stage?.noBackspace ?? false,
    timeLimitSeconds: stage?.timeLimitSeconds ?? 0,
  });
  return {
    attemptId: crypto.randomUUID(),
    seed,
    setup: buildExerciseSetup(config, { language: "en" }, seed),
    expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  };
}

export function targetText(targets: { wpm: number | null; accuracy: number }): string {
  return [
    ...(targets.wpm === null ? [] : [`${String(targets.wpm)} wpm`]),
    `${String(targets.accuracy)}% accuracy`,
  ].join(" · ");
}

/** The keys missed in a run, most errors first. */
export function missedKeys(stats: Record<string, KeyStat>, limit = 8) {
  return Object.entries(stats)
    .filter(([char, stat]) => char !== " " && stat.errors > 0)
    .sort(([, a], [, b]) => b.errors - a.errors)
    .slice(0, limit)
    .map(([char, stat]) => ({ char, errors: stat.errors, presses: stat.presses }));
}

/** The verdict under a finished run: numbers against targets, missed keys, what next. */
function StageResult({
  lesson,
  stageIndex,
  result,
  saving,
  guest,
  onOutcome,
  onRetry,
  onNext,
  nextLabel,
}: {
  lesson: CourseLesson;
  stageIndex: number;
  result: TypingResult;
  saving: SavingState;
  guest: boolean;
  onOutcome: (outcome: StageOutcome) => void;
  onRetry: () => void;
  onNext: () => void;
  nextLabel: string;
}) {
  const stage = lesson.practice[stageIndex];
  const targets = stage ? stageTargets(lesson, stage) : { wpm: null, accuracy: 0 };
  // Signed in, only the server's verdict counts: a flagged or unsaved run never passes.
  const submission = saving.status === "saved" ? saving.submission : null;
  const server =
    submission?.lesson && submission.integrity.status === "VERIFIED" ? submission.lesson : null;
  const flagged = submission !== null && submission.integrity.status !== "VERIFIED";
  const unsaved = !guest && (saving.status === "error" || saving.status === "saved-unconfirmed");
  const passed = guest ? drillPassed(targets, result) : (server?.passed ?? false);
  const waiting = !guest && (saving.status === "saving" || saving.status === "pending");

  // Report the outcome once (and keep a visitor's run on this device).
  const reported = useRef(false);
  useEffect(() => {
    if (reported.current || waiting) return;
    reported.current = true;
    if (guest) {
      recordLocalRun(
        {
          lesson: lesson.slug,
          stage: stageIndex,
          wpm: result.wpm,
          accuracy: result.accuracy,
          passed,
          at: new Date().toISOString(),
        },
        result.keyStats,
      );
    }
    onOutcome({
      stage: stageIndex,
      wpm: result.wpm,
      accuracy: result.accuracy,
      passed,
      keyStats: result.keyStats,
      lessonCompleted: server?.lessonCompleted ?? false,
    });
  }, [waiting, guest, lesson.slug, stageIndex, result, passed, server, onOutcome]);

  const missed = missedKeys(result.keyStats);
  const metWpm = targets.wpm === null || result.wpm >= targets.wpm;
  const metAccuracy = result.accuracy >= targets.accuracy;

  return (
    <div className="flex flex-col gap-6">
      <div
        className={cx(
          "rounded-(--radius-card) border p-5",
          waiting
            ? "border-border bg-surface"
            : passed
              ? "border-success/40 bg-success/5"
              : "border-warning/40 bg-warning/5",
        )}
        role="status"
      >
        <p
          className={cx(
            "text-lg font-semibold",
            waiting ? "text-fg-muted" : passed ? "text-success" : "text-warning",
          )}
        >
          {waiting
            ? "Checking your run…"
            : passed
              ? "✓ Passed"
              : flagged
                ? "Not counted"
                : unsaved
                  ? "Couldn't check this run"
                  : "Not yet — try once more"}
        </p>
        <p className="text-sm text-fg-muted">Target: {targetText(targets)}</p>
        {flagged && (
          <p className="mt-1 text-sm text-fg-muted">
            The run looked automated or irregular, so it doesn&apos;t count toward the lesson.
          </p>
        )}
        {saving.status === "error" && (
          <p className="mt-1 text-sm text-error">Not saved: {saving.message}</p>
        )}
        {saving.status === "saved-unconfirmed" && (
          <p className="mt-1 text-sm text-fg-muted">
            It was saved; reopen the lesson to see whether it passed.
          </p>
        )}
      </div>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Speed", value: `${String(Math.round(result.wpm))} wpm`, ok: metWpm },
          { label: "Accuracy", value: `${result.accuracy.toFixed(1)}%`, ok: metAccuracy },
          { label: "Correct keys", value: String(result.correctKeystrokes), ok: true },
          { label: "Mistakes", value: String(result.errors), ok: result.errors === 0 },
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-border bg-surface p-3">
            <dt className="text-xs text-fg-muted">{item.label}</dt>
            <dd
              className={cx(
                "text-2xl font-semibold tabular-nums",
                item.ok ? "text-fg" : "text-warning",
              )}
            >
              {item.value}
            </dd>
          </div>
        ))}
      </dl>
      {missed.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-fg-muted">Missed keys:</span>
          {missed.map((item) => (
            <kbd
              key={item.char}
              className="rounded-md border border-error/40 bg-error/8 px-2 py-0.5 text-error"
              title={`${String(item.errors)} of ${String(item.presses)}`}
            >
              {item.char} <span className="text-xs opacity-75">×{item.errors}</span>
            </kbd>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        <Button onClick={onNext} disabled={waiting}>
          {nextLabel}
        </Button>
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      </div>
      {guest && (
        <p className="text-xs text-fg-muted">
          Practising as a guest: your progress is kept on this device only.
        </p>
      )}
    </div>
  );
}

/**
 * One practice stage. Signed in, the server issues it (lesson exercise) and judges the
 * submitted run; visitors get the same text built here. The keyboard and hands guide
 * every key without slowing the typing down.
 */
export function StageRunner({
  lesson,
  stageIndex,
  exerciseId,
  guest,
  onOutcome,
  onNext,
  nextLabel,
  onExit,
}: {
  lesson: CourseLesson;
  stageIndex: number;
  /** The server's exercise for this stage (signed in). */
  exerciseId: string | null;
  guest: boolean;
  onOutcome: (outcome: StageOutcome) => void;
  onNext: () => void;
  nextLabel: string;
  onExit: () => void;
}) {
  const start = useStartExercise();
  const [round, setRound] = useState(0);
  const [session, setSession] = useState<TypingSession | null>(null);
  const stage = lesson.practice[stageIndex];
  const { mutate } = start;

  // A visitor's text is made here, anew for each try.
  const guestTest = useMemo(
    () => (guest ? { round, test: localTest(lesson, stageIndex) } : null),
    [guest, lesson, stageIndex, round],
  );
  // Signed in, the server issues each try.
  useEffect(() => {
    if (guest || !exerciseId) return;
    mutate(exerciseId);
  }, [guest, exerciseId, round, mutate]);
  const test = guest ? (guestTest?.test ?? null) : start.isPending ? null : (start.data ?? null);

  if (!stage) return null;
  const targets = stageTargets(lesson, stage);
  const rules = [
    ...(stage.stopOnError ? ["fix each mistake to continue"] : []),
    ...(stage.noBackspace ? ["no Backspace"] : []),
    ...(stage.timeLimitSeconds ? [`${String(stage.timeLimitSeconds)} s`] : []),
  ];

  const header = (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <p className="text-xs font-medium tracking-wide text-accent uppercase">
          Practice {stageIndex + 1} of {lesson.practice.length}
        </p>
        <h2 className="text-xl font-semibold">{stage.title}</h2>
        <p className="text-sm text-fg-muted">
          Target: {targetText(targets)}
          {rules.length > 0 && ` · ${rules.join(", ")}`}
        </p>
      </div>
      <Button variant="ghost" className="h-8 px-2.5 text-xs" onClick={onExit}>
        ← Back to the lesson
      </Button>
    </div>
  );

  if (!guest && !exerciseId) {
    return (
      <div className="flex flex-col gap-4">
        {header}
        <Alert tone="error">This exercise isn&apos;t available yet. Try again later.</Alert>
      </div>
    );
  }
  if (start.isError) {
    return (
      <div className="flex flex-col gap-4">
        {header}
        <Alert tone="error">{errorMessage(start.error)}</Alert>
      </div>
    );
  }
  if (!test) {
    return (
      <div className="flex flex-col gap-4">
        {header}
        <p className="flex items-center gap-2 text-fg-muted" aria-live="polite">
          <Spinner /> Preparing your practice…
        </p>
      </div>
    );
  }

  const retry = () => {
    setRound((value) => value + 1);
  };

  return (
    <IssuedTestRunner
      key={test.attemptId}
      test={test}
      saved={!guest}
      onSession={setSession}
      label={`${lesson.title} · ${stage.title}`}
      inputLabel="Type the practice text shown"
      header={header}
      onNext={onNext}
      nextLabel={nextLabel}
      keyboard={(nextChar) => (
        <KeyboardHands char={nextChar} animate={false} caption={false} className="mt-2" />
      )}
      renderResult={(saving) =>
        session?.result ? (
          <StageResult
            lesson={lesson}
            stageIndex={stageIndex}
            result={session.result}
            saving={saving}
            guest={guest}
            onOutcome={onOutcome}
            onRetry={retry}
            onNext={onNext}
            nextLabel={nextLabel}
          />
        ) : null
      }
    />
  );
}
