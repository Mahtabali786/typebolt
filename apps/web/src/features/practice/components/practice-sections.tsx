"use client";

import {
  PRACTICE_MODE_INFO,
  PRACTICE_MODES,
  type FindingSeverity,
  type PerformanceProfile,
  type PracticeMode,
  type PracticeProgress,
} from "@typinglab/shared";

import { Button } from "@/components/ui/button";
import { cx } from "@/lib/cx";

const SEVERITY: Record<FindingSeverity, { label: string; dot: string }> = {
  high: { label: "High priority", dot: "bg-error" },
  medium: { label: "Worth working on", dot: "bg-warning" },
  low: { label: "Minor", dot: "bg-fg-subtle" },
};

export function Findings({
  profile,
  onPractise,
  busy,
}: {
  profile: PerformanceProfile;
  onPractise: (mode: PracticeMode) => void;
  busy: boolean;
}) {
  return (
    <section
      aria-labelledby="findings-heading"
      className="rounded-(--radius-card) border border-border bg-surface p-5"
    >
      <h2 id="findings-heading" className="text-base font-semibold">
        What your results show
      </h2>
      <p className="mt-0.5 text-xs text-fg-muted">
        From your last {profile.tests} verified tests and 30 days of keystrokes.
      </p>
      {profile.findings.length === 0 ? (
        <p className="mt-4 text-sm text-fg-muted">
          {profile.tests === 0
            ? "No results yet. Take a few typing tests and your weaknesses will show up here."
            : "Nothing stands out — your typing is well balanced."}
        </p>
      ) : (
        <ul className="mt-4 flex flex-col divide-y divide-border">
          {profile.findings.map((finding) => (
            <li key={finding.kind} className="flex items-start justify-between gap-4 py-3">
              <div className="flex gap-3">
                <span
                  className={cx(
                    "mt-1.5 size-2 shrink-0 rounded-full",
                    SEVERITY[finding.severity].dot,
                  )}
                  aria-hidden="true"
                />
                <div className="text-sm">
                  <p className="font-medium">
                    {finding.title}{" "}
                    <span className="text-xs font-normal text-fg-muted">
                      · {SEVERITY[finding.severity].label}
                    </span>
                  </p>
                  <p className="text-fg-muted">{finding.detail}</p>
                </div>
              </div>
              <Button
                variant="secondary"
                className="h-8 shrink-0 text-xs"
                disabled={busy}
                aria-label={`Practise: ${PRACTICE_MODE_INFO[finding.mode].title}`}
                onClick={() => {
                  onPractise(finding.mode);
                }}
              >
                Practise
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function ModeGrid({
  profile,
  progress,
  onPractise,
  busy,
}: {
  profile: PerformanceProfile | undefined;
  progress: PracticeProgress | undefined;
  onPractise: (mode: PracticeMode) => void;
  busy: boolean;
}) {
  const recommended = new Set(profile?.recommendedModes ?? []);
  const modes = PRACTICE_MODES.filter((mode) => mode !== "daily");
  return (
    <section aria-labelledby="modes-heading">
      <h2 id="modes-heading" className="text-base font-semibold">
        All practice modes
      </h2>
      <p className="mt-0.5 text-xs text-fg-muted">
        Each drill is generated from your own results. Pass two in a row to level up.
      </p>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {modes.map((mode) => {
          const stats = progress?.modes.find((entry) => entry.mode === mode);
          return (
            <li key={mode}>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  onPractise(mode);
                }}
                className="flex h-full w-full flex-col gap-1 rounded-(--radius-card) border border-border bg-surface p-4 text-start transition hover:border-accent disabled:opacity-60"
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="font-medium">{PRACTICE_MODE_INFO[mode].title}</span>
                  {recommended.has(mode) && (
                    <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-accent">
                      Recommended
                    </span>
                  )}
                </span>
                <span className="text-xs text-fg-muted">
                  {PRACTICE_MODE_INFO[mode].description}
                </span>
                <span className="mt-auto pt-2 text-xs text-fg-muted tabular-nums">
                  Level {stats?.nextLevel ?? 1}
                  {stats
                    ? ` · ${String(stats.passed)}/${String(stats.sessions)} passed`
                    : " · not tried yet"}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const value = (number: number | null, suffix: string, digits = 0) =>
  number === null ? "–" : `${number.toFixed(digits)}${suffix}`;

function Change({
  before,
  after,
  suffix,
  digits = 0,
}: {
  before: number | null;
  after: number | null;
  suffix: string;
  digits?: number;
}) {
  if (before === null || after === null) return <span className="text-fg-subtle">–</span>;
  const change = after - before;
  const tone =
    Math.abs(change) < 10 ** -digits
      ? "text-fg-muted"
      : change > 0
        ? "text-success"
        : "text-warning";
  return (
    <span className={tone}>
      {change > 0 ? "+" : ""}
      {change.toFixed(digits)}
      {suffix}
    </span>
  );
}

export function ProgressSection({ progress }: { progress: PracticeProgress }) {
  const { comparison } = progress;
  return (
    <section
      aria-labelledby="progress-heading"
      className="rounded-(--radius-card) border border-border bg-surface p-5"
    >
      <h2 id="progress-heading" className="text-base font-semibold">
        Before and after practice
      </h2>
      {!comparison ? (
        <p className="mt-2 text-sm text-fg-muted">
          Complete a drill and your regular tests will be compared before and after you started
          practising.
        </p>
      ) : (
        <>
          <p className="mt-0.5 text-xs text-fg-muted">
            Regular tests in the 30 days before your first drill (
            {new Date(comparison.since).toLocaleDateString()}) against tests since.{" "}
            {progress.passed} of {progress.sessions} drills passed in the last 90 days.
          </p>
          <div className="mt-4 grid gap-6 md:grid-cols-2">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Regular tests before and after practice</caption>
              <thead className="text-xs text-fg-muted">
                <tr>
                  <th scope="col" className="pb-2 font-normal" />
                  <th scope="col" className="pb-2 text-end font-normal">
                    Before
                  </th>
                  <th scope="col" className="pb-2 text-end font-normal">
                    Since
                  </th>
                  <th scope="col" className="pb-2 text-end font-normal">
                    Change
                  </th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                <tr className="border-t border-border">
                  <th scope="row" className="py-2 font-normal text-fg-muted">
                    Tests
                  </th>
                  <td className="py-2 text-end">{comparison.before.tests}</td>
                  <td className="py-2 text-end">{comparison.after.tests}</td>
                  <td />
                </tr>
                <tr className="border-t border-border">
                  <th scope="row" className="py-2 font-normal text-fg-muted">
                    Speed
                  </th>
                  <td className="py-2 text-end">{value(comparison.before.averageWpm, " wpm")}</td>
                  <td className="py-2 text-end">{value(comparison.after.averageWpm, " wpm")}</td>
                  <td className="py-2 text-end">
                    <Change
                      before={comparison.before.averageWpm}
                      after={comparison.after.averageWpm}
                      suffix=" wpm"
                      digits={1}
                    />
                  </td>
                </tr>
                <tr className="border-t border-border">
                  <th scope="row" className="py-2 font-normal text-fg-muted">
                    Accuracy
                  </th>
                  <td className="py-2 text-end">
                    {value(comparison.before.averageAccuracy, "%", 1)}
                  </td>
                  <td className="py-2 text-end">
                    {value(comparison.after.averageAccuracy, "%", 1)}
                  </td>
                  <td className="py-2 text-end">
                    <Change
                      before={comparison.before.averageAccuracy}
                      after={comparison.after.averageAccuracy}
                      suffix="%"
                      digits={1}
                    />
                  </td>
                </tr>
              </tbody>
            </table>
            {comparison.keys.length > 0 && (
              <table className="w-full text-left text-sm">
                <caption className="mb-2 text-start text-xs text-fg-muted">
                  Accuracy of the keys you drilled, in regular typing
                </caption>
                <thead className="text-xs text-fg-muted">
                  <tr>
                    <th scope="col" className="pb-2 font-normal">
                      Key
                    </th>
                    <th scope="col" className="pb-2 text-end font-normal">
                      Before
                    </th>
                    <th scope="col" className="pb-2 text-end font-normal">
                      Since
                    </th>
                    <th scope="col" className="pb-2 text-end font-normal">
                      Change
                    </th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {comparison.keys.map((key) => (
                    <tr key={key.key} className="border-t border-border">
                      <th scope="row" className="py-1.5 font-mono font-semibold">
                        {key.key}
                      </th>
                      <td className="py-1.5 text-end">{value(key.before, "%", 1)}</td>
                      <td className="py-1.5 text-end">{value(key.after, "%", 1)}</td>
                      <td className="py-1.5 text-end">
                        <Change before={key.before} after={key.after} suffix="%" digits={1} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </section>
  );
}
