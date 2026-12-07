"use client";

import type { ExamSession } from "@typinglab/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/features/auth/api";
import { IssuedTestRunner } from "@/features/typing/components/issued-test-runner";
import type { SavingState } from "@/features/typing/hooks/use-result-saving";
import { ApiError, errorMessage } from "@/lib/api-client";

import { useExam, useStartExam } from "../api";
import { describeCriteria, formatDuration, PASSAGE_KIND_LABELS } from "../lib/format";
import { AttemptTable } from "./exam-catalog";

/** After the sitting: wait for the server's verdict, then open the full report. */
function Submitting({ saving }: { saving: SavingState }) {
  const router = useRouter();
  const savedId =
    saving.status === "saved"
      ? saving.submission.attemptId
      : saving.status === "saved-unconfirmed"
        ? saving.attemptId
        : null;
  useEffect(() => {
    if (savedId) router.push(`/exams/results/${savedId}`);
  }, [savedId, router]);

  if (saving.status === "error") {
    return <Alert tone="error">Your sitting could not be submitted: {saving.message}</Alert>;
  }
  return (
    <p className="flex items-center gap-2 text-fg-muted" aria-live="polite">
      <Spinner /> Submitting and marking your exam…
    </p>
  );
}

/** An exam's rules and start button, then the timed sitting itself. */
export function ExamRoom({ slug }: { slug: string }) {
  const exam = useExam(slug);
  const { isAuthenticated } = useAuth();
  const start = useStartExam();
  const [session, setSession] = useState<ExamSession | null>(null);

  if (exam.isPending) {
    return (
      <p className="flex items-center gap-2 text-fg-muted" aria-live="polite">
        <Spinner /> Loading exam…
      </p>
    );
  }
  if (exam.isError) {
    return (
      <p className="text-error">
        {exam.error instanceof ApiError && exam.error.status === 404
          ? "This exam doesn't exist or isn't published."
          : errorMessage(exam.error)}
      </p>
    );
  }

  const data = exam.data;
  if (session) {
    return (
      <IssuedTestRunner
        key={session.attemptId}
        test={session}
        label={session.exam.title}
        showLiveStats={session.exam.showLiveStats}
        nextLabel="See the report"
        onNext={() => undefined}
        inputLabel="Type the exam passage shown"
        renderResult={(saving) => <Submitting saving={saving} />}
        header={
          <div>
            <p className="text-xs font-medium tracking-wide text-accent uppercase">
              Examination · {formatDuration(session.exam.criteria.durationSeconds)}
            </p>
            <h2 className="text-xl font-semibold">{session.exam.title}</h2>
            {session.exam.passageTitle && (
              <p className="text-sm text-fg-muted">{session.exam.passageTitle}</p>
            )}
          </div>
        }
        banner={
          !data.allowBackspace ? (
            <p className="text-xs text-warning">Backspace is disabled in this exam.</p>
          ) : undefined
        }
      />
    );
  }

  const remaining = data.attempts?.remainingToday;
  const canStart = isAuthenticated && remaining !== 0;
  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <Link href="/exams" className="text-sm text-fg-muted hover:text-fg">
          ← Exams
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">{data.title}</h1>
        <p className="max-w-2xl text-fg-muted">{data.description}</p>
      </header>

      <section
        aria-labelledby="rules-heading"
        className="grid gap-6 rounded-(--radius-card) border border-border bg-surface p-5 md:grid-cols-2"
      >
        <div>
          <h2 id="rules-heading" className="text-sm font-semibold">
            The exam
          </h2>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-fg-muted">Time limit</dt>
            <dd>{formatDuration(data.criteria.durationSeconds)}</dd>
            <dt className="text-fg-muted">Passage</dt>
            <dd>
              {data.passage.title ??
                `A random ${PASSAGE_KIND_LABELS[data.passage.kind].toLowerCase()}`}
            </dd>
            <dt className="text-fg-muted">Corrections</dt>
            <dd>{data.allowBackspace ? "Backspace allowed" : "Backspace disabled"}</dd>
            <dt className="text-fg-muted">Live statistics</dt>
            <dd>{data.showLiveStats ? "Shown" : "Hidden until the end"}</dd>
            <dt className="text-fg-muted">Attempts</dt>
            <dd>
              {data.maxAttemptsPerDay === null
                ? "Unlimited"
                : `${String(data.maxAttemptsPerDay)} per day${remaining === undefined || remaining === null ? "" : ` (${String(remaining)} left today)`}`}
            </dd>
          </dl>
        </div>
        <div>
          <h2 className="text-sm font-semibold">To pass</h2>
          <ul className="mt-2 flex list-disc flex-col gap-1 ps-5 text-sm">
            {describeCriteria(data.criteria).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-fg-muted">
            The time starts with your first keystroke. Results flagged by the integrity checks (for
            example pasted text) never pass.
          </p>
        </div>
      </section>

      {start.isError && <Alert tone="error">{errorMessage(start.error)}</Alert>}
      {isAuthenticated ? (
        <Button
          className="self-start"
          disabled={!canStart}
          pending={start.isPending}
          onClick={() => {
            start.mutate(slug, {
              onSuccess: (next) => {
                setSession(next);
                window.scrollTo({ top: 0 });
              },
            });
          }}
        >
          {remaining === 0 ? "No attempts left today" : "Start the exam"}
        </Button>
      ) : (
        <Alert tone="info">
          <Link
            href={`/login?next=/exams/${slug}`}
            className="font-medium text-accent hover:underline"
          >
            Sign in
          </Link>{" "}
          to sit this exam and receive a result report.
        </Alert>
      )}

      {data.attempts && data.attempts.recent.length > 0 && (
        <section aria-labelledby="recent-heading" className="flex flex-col gap-3">
          <h2 id="recent-heading" className="text-lg font-semibold">
            Your recent sittings
          </h2>
          <AttemptTable attempts={data.attempts.recent} />
        </section>
      )}
    </div>
  );
}
