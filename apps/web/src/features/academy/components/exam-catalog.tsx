"use client";

import type { ExamAttemptItem, ExamSummary } from "@typinglab/shared";
import Link from "next/link";

import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/features/auth/api";
import { errorMessage } from "@/lib/api-client";

import { useExamAttempts, useExams } from "../api";
import { describeCriteria, formatDuration, LEVEL_LABELS, PASSAGE_KIND_LABELS } from "../lib/format";

function ExamCard({ exam }: { exam: ExamSummary }) {
  return (
    <Link
      href={`/exams/${exam.slug}`}
      className="flex flex-col gap-3 rounded-(--radius-card) border border-border bg-surface p-5 transition-colors hover:border-accent/50"
    >
      <div className="flex flex-wrap gap-2 text-xs">
        <span className="rounded-full bg-accent-soft px-2 py-0.5 font-medium text-accent">
          {formatDuration(exam.criteria.durationSeconds)}
        </span>
        <span className="rounded-full bg-surface-muted px-2 py-0.5 text-fg-muted">
          {LEVEL_LABELS[exam.difficulty]}
        </span>
        <span className="rounded-full bg-surface-muted px-2 py-0.5 text-fg-muted">
          {PASSAGE_KIND_LABELS[exam.passage.kind]}
        </span>
      </div>
      <div>
        <h3 className="font-semibold">{exam.title}</h3>
        <p className="mt-1 text-sm text-fg-muted">{exam.description}</p>
      </div>
      <ul className="mt-auto flex list-disc flex-col gap-0.5 ps-5 text-xs text-fg-muted">
        {describeCriteria(exam.criteria).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </Link>
  );
}

export function AttemptTable({ attempts }: { attempts: ExamAttemptItem[] }) {
  if (attempts.length === 0) {
    return <p className="text-sm text-fg-muted">No sittings yet.</p>;
  }
  return (
    <table className="w-full text-sm">
      <thead className="text-start text-xs text-fg-muted">
        <tr>
          <th className="py-2 text-start font-medium">Exam</th>
          <th className="py-2 text-start font-medium">Date</th>
          <th className="py-2 text-end font-medium">WPM</th>
          <th className="py-2 text-end font-medium">Accuracy</th>
          <th className="py-2 text-end font-medium">Result</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border">
        {attempts.map((attempt) => (
          <tr key={attempt.attemptId}>
            <td className="py-2">
              <Link href={`/exams/results/${attempt.attemptId}`} className="hover:text-accent">
                {attempt.exam.title}
              </Link>
            </td>
            <td className="py-2 text-fg-muted">{new Date(attempt.startedAt).toLocaleString()}</td>
            <td className="py-2 text-end tabular-nums">
              {attempt.wpm === null ? "–" : Math.round(attempt.wpm)}
            </td>
            <td className="py-2 text-end tabular-nums">
              {attempt.accuracy === null ? "–" : `${attempt.accuracy.toFixed(1)}%`}
            </td>
            <td className="py-2 text-end font-medium">
              {attempt.passed === null ? (
                <span className="text-fg-muted">Not submitted</span>
              ) : attempt.passed ? (
                <span className="text-success">Pass</span>
              ) : (
                <span className="text-error">Fail</span>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Every published exam, and the signed-in user's recent sittings. */
export function ExamCatalog() {
  const exams = useExams();
  const { isAuthenticated } = useAuth();
  const attempts = useExamAttempts(isAuthenticated);

  if (exams.isPending) {
    return (
      <p className="flex items-center gap-2 text-fg-muted" aria-live="polite">
        <Spinner /> Loading exams…
      </p>
    );
  }
  if (exams.isError) {
    return <p className="text-error">Couldn&apos;t load the exams: {errorMessage(exams.error)}</p>;
  }
  return (
    <div className="flex flex-col gap-10">
      <div className="grid gap-4 md:grid-cols-3">
        {exams.data.map((exam) => (
          <ExamCard key={exam.id} exam={exam} />
        ))}
      </div>
      {isAuthenticated && (
        <section aria-labelledby="history-heading" className="flex flex-col gap-3">
          <h2 id="history-heading" className="text-lg font-semibold">
            Your sittings
          </h2>
          {attempts.data && <AttemptTable attempts={attempts.data} />}
        </section>
      )}
    </div>
  );
}
