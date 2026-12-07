"use client";

import type { LessonDetail, LessonExercise, LessonSession } from "@typinglab/shared";
import Link from "next/link";
import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/features/auth/api";
import { IssuedTestRunner } from "@/features/typing/components/issued-test-runner";
import { ApiError, errorMessage } from "@/lib/api-client";

import { useLesson, useStartExercise } from "../api";
import { paragraphs } from "../lib/format";

function targetText(targets: LessonExercise["targets"]): string {
  const parts = [
    ...(targets.wpm === null ? [] : [`${String(targets.wpm)} wpm`]),
    ...(targets.accuracy === null ? [] : [`${String(targets.accuracy)}% accuracy`]),
  ];
  return parts.length > 0 ? parts.join(" · ") : "Complete it";
}

function ruleText(rules: LessonExercise["rules"]): string | null {
  const parts = [
    ...(rules.stopOnError ? ["fix every mistake to continue"] : []),
    ...(rules.noBackspace ? ["no Backspace"] : []),
    ...(rules.timeLimitSeconds > 0 ? [`${String(rules.timeLimitSeconds)} s limit`] : []),
  ];
  return parts.length > 0 ? parts.join(", ") : null;
}

function ExerciseList({
  lesson,
  onStart,
  pendingId,
  canStart,
}: {
  lesson: LessonDetail;
  onStart: (exercise: LessonExercise) => void;
  pendingId: string | null;
  canStart: boolean;
}) {
  return (
    <ol className="flex flex-col gap-3">
      {lesson.exercises.map((exercise, index) => {
        const rules = ruleText(exercise.rules);
        return (
          <li
            key={exercise.id}
            className="flex flex-wrap items-center gap-4 rounded-(--radius-card) border border-border bg-surface p-4"
          >
            <span className="text-sm font-semibold text-fg-muted tabular-nums">{index + 1}</span>
            <div className="min-w-0 flex-1">
              <p className="font-medium">{exercise.title}</p>
              <p className="text-xs text-fg-muted">
                Target: {targetText(exercise.targets)}
                {rules && ` · ${rules}`}
              </p>
            </div>
            {exercise.best && (
              <span
                className={exercise.best.passed ? "text-sm text-success" : "text-sm text-fg-muted"}
              >
                {exercise.best.passed ? "✓ Passed" : "Best"} · {Math.round(exercise.best.wpm)} wpm ·{" "}
                {exercise.best.accuracy.toFixed(1)}%
              </span>
            )}
            <Button
              variant={exercise.best?.passed ? "secondary" : "primary"}
              disabled={!canStart || pendingId !== null}
              pending={pendingId === exercise.id}
              onClick={() => {
                onStart(exercise);
              }}
            >
              {exercise.best ? "Practise again" : "Start"}
            </Button>
          </li>
        );
      })}
    </ol>
  );
}

/** A lesson: its teaching text and tips, its exercises, and the exercise being played. */
export function LessonView({ course, slug }: { course: string; slug: string }) {
  const lesson = useLesson(course, slug);
  const { isAuthenticated } = useAuth();
  const start = useStartExercise();
  const [session, setSession] = useState<LessonSession | null>(null);

  if (lesson.isPending) {
    return (
      <p className="flex items-center gap-2 text-fg-muted" aria-live="polite">
        <Spinner /> Loading lesson…
      </p>
    );
  }
  if (lesson.isError) {
    return (
      <p className="text-error">
        {lesson.error instanceof ApiError && lesson.error.status === 404
          ? "This lesson doesn't exist or isn't published."
          : errorMessage(lesson.error)}
      </p>
    );
  }

  const data = lesson.data;
  const play = (exercise: LessonExercise) => {
    start.mutate(exercise.id, {
      onSuccess: (next) => {
        setSession(next);
        window.scrollTo({ top: 0 });
      },
    });
  };

  if (session) {
    const index = data.exercises.findIndex((exercise) => exercise.id === session.exercise.id);
    const following = data.exercises[index + 1];
    return (
      <IssuedTestRunner
        key={session.attemptId}
        test={session}
        label={`${data.title} · ${session.exercise.title}`}
        inputLabel="Type the exercise text shown"
        nextLabel={following ? `Next: ${following.title}` : "Back to the lesson"}
        onNext={() => {
          if (following) play(following);
          else setSession(null);
        }}
        header={
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium tracking-wide text-accent uppercase">
                {data.title} · exercise {index + 1} of {data.exercises.length}
              </p>
              <h2 className="text-xl font-semibold">{session.exercise.title}</h2>
              <p className="text-sm text-fg-muted">
                Target: {targetText(session.exercise.targets)}
              </p>
            </div>
            <Button
              variant="ghost"
              className="h-8 px-2.5 text-xs"
              onClick={() => {
                setSession(null);
              }}
            >
              ← Back to the lesson
            </Button>
          </div>
        }
      />
    );
  }

  const locked = data.status === "LOCKED";
  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <Link href={`/academy/${data.course.slug}`} className="text-sm text-fg-muted hover:text-fg">
          ← {data.course.title}
        </Link>
        <p className="text-xs font-medium tracking-wide text-accent uppercase">
          Lesson {data.unit}.{data.position}
          {data.status === "COMPLETED" && " · completed"}
        </p>
        <h1 className="text-2xl font-bold tracking-tight">{data.title}</h1>
        {data.description && <p className="text-fg-muted">{data.description}</p>}
      </header>

      <div className="grid gap-8 lg:grid-cols-[1fr_18rem]">
        <section aria-labelledby="instructions-heading" className="flex flex-col gap-3">
          <h2 id="instructions-heading" className="sr-only">
            Instructions
          </h2>
          {paragraphs(data.instructions).map((paragraph) => (
            <p key={paragraph} className="leading-relaxed whitespace-pre-line">
              {paragraph}
            </p>
          ))}
          {data.newKeys.length > 0 && (
            <p className="flex flex-wrap items-center gap-2 text-sm text-fg-muted">
              New keys:
              {data.newKeys.map((key) => (
                <kbd
                  key={key}
                  className="rounded border border-border px-1.5 py-0.5 font-mono text-fg"
                >
                  {key === " " ? "space" : key}
                </kbd>
              ))}
            </p>
          )}
        </section>
        {data.tips.length > 0 && (
          <aside
            aria-labelledby="tips-heading"
            className="h-fit rounded-(--radius-card) border border-border bg-surface p-4"
          >
            <h2 id="tips-heading" className="text-sm font-semibold">
              Tips
            </h2>
            <ul className="mt-2 flex list-disc flex-col gap-1.5 ps-5 text-sm text-fg-muted">
              {data.tips.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
          </aside>
        )}
      </div>

      <section aria-labelledby="exercises-heading" className="flex flex-col gap-3">
        <h2 id="exercises-heading" className="text-lg font-semibold">
          Exercises
        </h2>
        {!isAuthenticated && (
          <Alert tone="info">
            <Link
              href={`/login?next=/academy/${course}/${slug}`}
              className="font-medium text-accent hover:underline"
            >
              Sign in
            </Link>{" "}
            to play the exercises and save your progress.
          </Alert>
        )}
        {locked && (
          <Alert tone="info">Complete the previous lesson to unlock these exercises.</Alert>
        )}
        {start.isError && <Alert tone="error">{errorMessage(start.error)}</Alert>}
        <ExerciseList
          lesson={data}
          onStart={play}
          pendingId={start.isPending ? start.variables : null}
          canStart={isAuthenticated && !locked}
        />
        {data.status === "COMPLETED" && data.next && (
          <Link
            href={`/academy/${data.course.slug}/${data.next.slug}`}
            className="self-start text-sm font-medium text-accent hover:underline"
          >
            Next lesson: {data.next.title} →
          </Link>
        )}
      </section>
    </div>
  );
}
