"use client";

import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { SpeedChart } from "@/features/typing/components/speed-chart";
import { ApiError, errorMessage } from "@/lib/api-client";
import { cx } from "@/lib/cx";

import { useExamReport } from "../api";
import { formatDuration, PASSAGE_KIND_LABELS } from "../lib/format";
import { formatCheck } from "../lib/report";

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-fg-muted">{label}</dt>
      <dd className="text-xl font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

/** The result report of one exam sitting: verdict, criteria, performance and errors. */
export function ExamReport({ attemptId }: { attemptId: string }) {
  const report = useExamReport(attemptId);

  if (report.isPending) {
    return (
      <p className="flex items-center gap-2 text-fg-muted" aria-live="polite">
        <Spinner /> Loading the report…
      </p>
    );
  }
  if (report.isError) {
    return (
      <p className="text-error">
        {report.error instanceof ApiError && report.error.status === 404
          ? "This report doesn't exist or isn't yours."
          : errorMessage(report.error)}
      </p>
    );
  }

  const data = report.data;
  const { result } = data;
  const flagged = data.integrity.status === "FLAGGED";
  const verdict = data.passed === null ? "Not submitted" : data.passed ? "Pass" : "Fail";

  return (
    <article className="flex flex-col gap-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <Link
            href={`/exams/${data.exam.slug}`}
            className="text-sm text-fg-muted hover:text-fg print:hidden"
          >
            ← {data.exam.title}
          </Link>
          <p className="text-xs font-medium tracking-wide text-accent uppercase">Result report</p>
          <h1 className="text-2xl font-bold tracking-tight">{data.exam.title}</h1>
          <p className="text-sm text-fg-muted">
            {new Date(data.startedAt).toLocaleString()} ·{" "}
            {formatDuration(data.criteria.durationSeconds)} limit
          </p>
        </div>
        <div className="flex items-center gap-3">
          <p
            className={cx(
              "rounded-full px-4 py-1.5 text-lg font-bold",
              data.passed === true && "bg-success/15 text-success",
              data.passed === false && "bg-error/12 text-error",
              data.passed === null && "bg-surface-muted text-fg-muted",
            )}
            aria-label={`Result: ${verdict}`}
          >
            {verdict}
          </p>
          <Button
            variant="secondary"
            className="print:hidden"
            onClick={() => {
              window.print();
            }}
          >
            Print
          </Button>
        </div>
      </header>

      {flagged && (
        <p className="rounded-lg border border-warning/40 bg-warning/8 px-3 py-2 text-sm text-warning">
          This sitting was flagged by the integrity checks (
          {data.integrity.flags.join(", ").toLowerCase().replaceAll("_", " ")}), so it cannot pass.
        </p>
      )}

      <section aria-labelledby="criteria-heading" className="flex flex-col gap-3">
        <h2 id="criteria-heading" className="text-lg font-semibold">
          Passing criteria
        </h2>
        <table className="w-full max-w-2xl text-sm">
          <thead className="text-xs text-fg-muted">
            <tr>
              <th className="py-2 text-start font-medium">Criterion</th>
              <th className="py-2 text-start font-medium">Required</th>
              <th className="py-2 text-start font-medium">Achieved</th>
              <th className="py-2 text-end font-medium">Result</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data.checks.map((check) => {
              const { required, actual } = formatCheck(check);
              return (
                <tr key={check.criterion}>
                  <td className="py-2">{check.label}</td>
                  <td className="py-2 tabular-nums">{required}</td>
                  <td className="py-2 tabular-nums">{actual}</td>
                  <td
                    className={cx(
                      "py-2 text-end font-medium",
                      check.passed ? "text-success" : "text-error",
                    )}
                  >
                    {check.passed ? "✓ Met" : "✗ Not met"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      {result && (
        <section aria-labelledby="performance-heading" className="flex flex-col gap-4">
          <h2 id="performance-heading" className="text-lg font-semibold">
            Performance
          </h2>
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Stat label="Net speed" value={`${result.wpm.toFixed(1)} wpm`} />
            <Stat label="Gross speed" value={`${result.rawWpm.toFixed(1)} wpm`} />
            <Stat label="Accuracy" value={`${result.accuracy.toFixed(1)}%`} />
            <Stat label="Consistency" value={`${String(Math.round(result.consistency))}%`} />
            <Stat label="Correct characters" value={String(result.correctChars)} />
            <Stat
              label="Uncorrected errors"
              value={String(result.incorrectChars + result.extraChars + result.missedChars)}
            />
            <Stat label="Time used" value={`${(result.durationMs / 1000).toFixed(1)} s`} />
            <Stat
              label="Passage typed"
              value={data.progress === null ? "–" : `${String(Math.round(data.progress * 100))}%`}
            />
          </dl>
          <SpeedChart history={data.speed} />
        </section>
      )}

      <div className="grid gap-8 md:grid-cols-2">
        <section aria-labelledby="keys-heading" className="flex flex-col gap-2">
          <h2 id="keys-heading" className="text-base font-semibold">
            Keys with the most errors
          </h2>
          {data.weakestKeys.length === 0 ? (
            <p className="text-sm text-fg-muted">No key errors. Well done.</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {data.weakestKeys.map((key) => (
                <li key={key.key} className="rounded-lg border border-border px-3 py-2 text-sm">
                  <kbd className="font-mono font-semibold">{key.key}</kbd>{" "}
                  <span className="text-fg-muted">
                    {key.errors}/{key.presses}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section aria-labelledby="mistakes-heading" className="flex flex-col gap-2">
          <h2 id="mistakes-heading" className="text-base font-semibold">
            Mistyped words
          </h2>
          {data.mistakes.length === 0 ? (
            <p className="text-sm text-fg-muted">None.</p>
          ) : (
            <ul className="flex flex-col gap-1 text-sm">
              {data.mistakes.map((mistake, index) => (
                <li key={`${mistake.expected}-${String(index)}`} className="font-mono">
                  <span className="text-success">{mistake.expected}</span>{" "}
                  <span className="text-fg-muted">→</span>{" "}
                  <span className="text-error">{mistake.typed || "(skipped)"}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <p className="text-xs text-fg-muted">
        Passage: {data.passage.title ?? "Untitled"}
        {data.passage.kind && ` (${PASSAGE_KIND_LABELS[data.passage.kind]})`}
        {data.passage.attribution && ` — ${data.passage.attribution}`} · {data.passage.characters}{" "}
        characters. Criteria are those in force when the exam started.
      </p>
    </article>
  );
}
