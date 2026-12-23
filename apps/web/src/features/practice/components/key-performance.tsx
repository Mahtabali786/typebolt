"use client";

import {
  KEY_MIN_PRESSES,
  KEY_RATINGS,
  STANDARD_BENCHMARKS,
  TARGET_WPM,
  type KeyBenchmark,
  type KeyRating,
  type KeyReport,
  type PracticeMode,
  type RatedKey,
} from "@typinglab/shared";
import { useState, type ReactNode } from "react";

import { SegmentedControl } from "@/components/ui/segmented-control";
import { Sparkline } from "@/features/analytics/components/charts";
import { Icon } from "@/features/analytics/components/icons";

import { clampTarget, useBenchmark, type StandardId } from "../lib/benchmark-store";
import { keyChange } from "../lib/key-progress";

export const RATING_LABEL: Record<KeyRating, string> = {
  excellent: "Excellent",
  good: "Good",
  "needs-improvement": "Needs improvement",
  weak: "Weak",
};

const ms = (value: number) => `${String(Math.round(value))} ms`;
const share = (value: number) => `${String(Math.round(value))}%`;
const signed = (value: number, digits = 0) => `${value > 0 ? "+" : ""}${value.toFixed(digits)}`;

/** Rows shown before "Show all keys". */
const FIRST_ROWS = 8;

export function Rating({ rating }: { rating: KeyRating }) {
  return (
    <span className="pr-rating" data-rating={rating}>
      {RATING_LABEL[rating]}
    </span>
  );
}

// --- The benchmark ------------------------------------------------------------------------

function BenchmarkPicker({ averageWpm }: { averageWpm: number | null }) {
  const { method, targetWpm, standard, choose } = useBenchmark();
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    const value = Number(draft);
    if (draft !== null && draft !== "" && Number.isFinite(value)) {
      choose({ targetWpm: clampTarget(value) });
    }
    setDraft(null);
  };
  const level = STANDARD_BENCHMARKS.find((item) => item.id === standard);
  return (
    <div className="flex flex-col gap-2 sm:items-end">
      <SegmentedControl
        label="Measure your keys against"
        value={method}
        onChange={(value) => {
          choose({ method: value });
        }}
        options={[
          { value: "average", label: "My average" },
          { value: "target", label: "Target" },
          { value: "standard", label: "Standard" },
        ]}
      />
      {method === "average" && (
        <p className="text-xs text-fg-muted">
          {averageWpm === null
            ? "No tests yet: showing the average person's speed."
            : "Your latest 10 tests, on average."}
        </p>
      )}
      {method === "target" && (
        <div className="flex flex-wrap items-center gap-1.5">
          {TARGET_WPM.choices.map((wpm) => (
            <button
              key={wpm}
              type="button"
              className="pr-pill"
              aria-pressed={targetWpm === wpm}
              onClick={() => {
                setDraft(null);
                choose({ targetWpm: wpm });
              }}
            >
              {wpm}
            </button>
          ))}
          <label className="flex items-center gap-1.5 text-xs text-fg-muted">
            <span className="sr-only">Target speed</span>
            <input
              type="number"
              inputMode="numeric"
              className="pr-number"
              min={TARGET_WPM.min}
              max={TARGET_WPM.max}
              value={draft ?? String(targetWpm)}
              onChange={(event) => {
                setDraft(event.target.value);
              }}
              onBlur={commit}
              onKeyDown={(event) => {
                if (event.key === "Enter") commit();
              }}
            />
            wpm
          </label>
        </div>
      )}
      {method === "standard" && (
        <div className="flex flex-col gap-1.5 sm:items-end">
          <div className="flex flex-wrap gap-1.5">
            {STANDARD_BENCHMARKS.map((item) => (
              <button
                key={item.id}
                type="button"
                className="pr-pill"
                aria-pressed={standard === item.id}
                onClick={() => {
                  choose({ standard: item.id satisfies StandardId });
                }}
              >
                {item.label} · {item.wpm}
              </button>
            ))}
          </div>
          {level && <p className="text-xs text-fg-muted">{level.note}.</p>}
        </div>
      )}
    </div>
  );
}

// --- One key --------------------------------------------------------------------------------

function Figure({ label, value, note }: { label: string; value: string; note?: ReactNode }) {
  return (
    <div className="flex flex-col">
      <dt className="text-xs text-fg-muted">{label}</dt>
      <dd className="text-lg font-semibold tabular-nums">{value}</dd>
      {note && <dd className="text-xs text-fg-muted">{note}</dd>}
    </div>
  );
}

const LETTER_DRILLS: { mode: PracticeMode; label: string }[] = [
  { mode: "single-key", label: "Single key" },
  { mode: "key-combinations", label: "Combinations" },
  { mode: "weak-keys", label: "Words" },
  { mode: "sentences", label: "Sentences" },
];

function KeyDetail({
  item,
  benchmark,
  busy,
  onDrill,
}: {
  item: RatedKey;
  benchmark: KeyBenchmark;
  busy: boolean;
  onDrill: (mode: PracticeMode, keys: string[]) => void;
}) {
  const { current, drills, history } = item;
  const name = item.key.toUpperCase();
  const change = keyChange(item);
  const letter = /^\p{L}$/u.test(item.key);
  const options = letter
    ? LETTER_DRILLS
    : /^\p{Nd}$/u.test(item.key)
      ? [{ mode: "numbers" as const, label: "Numbers" }]
      : [{ mode: "punctuation" as const, label: "Punctuation" }];
  return (
    <div className="pr-key-detail" aria-live="polite">
      <div className="flex items-center gap-3">
        <span className="pr-key-big" aria-hidden="true">
          {name}
        </span>
        <div>
          <h3 className="pr-title text-lg">The {name} key</h3>
          <Rating rating={item.rating} />
        </div>
      </div>
      <p className="text-sm text-fg-muted">
        {item.speedRating === "excellent" && item.accuracyRating === "excellent"
          ? `Fast and accurate enough for ${String(benchmark.wpm)} wpm.`
          : item.speedShortfall > item.accuracyShortfall
            ? `Its response time fits about ${String(Math.round(item.keyWpm))} wpm. For ${String(benchmark.wpm)} wpm, aim for ${ms(benchmark.responseMs)} or less.`
            : `Mistakes hold it back. For ${String(benchmark.wpm)} wpm, aim for ${share(benchmark.accuracy)} or better.`}
      </p>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
        <Figure
          label="Accuracy"
          value={share(current.accuracy)}
          note={`Benchmark ${share(benchmark.accuracy)}`}
        />
        <Figure
          label="Response time"
          value={ms(current.responseMs)}
          note={`Benchmark ${ms(benchmark.responseMs)}`}
        />
        <Figure
          label="Errors"
          value={String(current.errors)}
          note={`In ${String(current.presses)} presses`}
        />
        <Figure
          label="Consistency"
          value={current.consistency === null ? "–" : share(current.consistency)}
          note={
            current.consistency === null
              ? "Measured from your next test"
              : current.hesitations !== null && `Hesitated on ${share(current.hesitations)}`
          }
        />
      </dl>
      {history.length > 1 && (
        <div className="grid grid-cols-2 gap-4">
          {(["accuracy", "responseMs"] as const).map((measure) => (
            <figure key={measure} className="min-w-0">
              <Sparkline values={history.map((point) => point[measure])} className="h-10 w-full" />
              <figcaption className="mt-1 text-xs text-fg-muted tabular-nums">
                {measure === "accuracy" ? "Accuracy" : "Response"}:{" "}
                {(measure === "accuracy" ? share : ms)(history[0]?.[measure] ?? 0)} →{" "}
                {(measure === "accuracy" ? share : ms)(history.at(-1)?.[measure] ?? 0)}
              </figcaption>
            </figure>
          ))}
        </div>
      )}
      {change && (
        <p className="text-xs text-fg-muted">
          Against your typing before: accuracy {signed(change.accuracy, 1)} points, response{" "}
          {signed(change.responseMs)} ms.
        </p>
      )}
      {drills && (
        <p className="text-xs text-fg-muted">
          {drills.sessions === 1
            ? `In your drill: ${share(drills.latest.accuracy)}, ${ms(drills.latest.responseMs)}.`
            : `Over ${String(drills.sessions)} drills: ${share(drills.first.accuracy)} → ${share(drills.latest.accuracy)}, ${ms(drills.first.responseMs)} → ${ms(drills.latest.responseMs)}.`}
        </p>
      )}
      <div className="flex flex-wrap gap-2" role="group" aria-label={`Drills for ${name}`}>
        {options.map((option) => (
          <button
            key={option.mode}
            type="button"
            className="pr-pill"
            disabled={busy}
            onClick={() => {
              onDrill(option.mode, letter ? [item.key] : []);
            }}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

// --- The section ----------------------------------------------------------------------------

/** Every key, weakest first, against the speed the visitor picked; one of them in detail. */
export function KeyPerformance({
  report,
  rated,
  unrated,
  benchmark,
  loading,
  error,
  busy,
  onDrill,
}: {
  report: KeyReport | undefined;
  rated: readonly RatedKey[];
  unrated: readonly string[];
  benchmark: KeyBenchmark;
  loading: boolean;
  error: string | null;
  busy: boolean;
  onDrill: (mode: PracticeMode, keys: string[]) => void;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const chosen = rated.find((key) => key.key === picked) ?? rated[0];
  const rows = all ? rated : rated.slice(0, FIRST_ROWS);
  const counts = KEY_RATINGS.map((rating) => ({
    rating,
    count: rated.filter((key) => key.rating === rating).length,
  }));
  return (
    <section className="pr-card flex flex-col gap-5 p-5" aria-labelledby="keys-heading">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="keys-heading" className="pr-title text-xl">
            Key performance
          </h2>
          <p className="mt-1 text-sm text-fg-muted">
            Is each key ready for <span className="font-semibold text-fg">{benchmark.wpm} wpm</span>
            ? Weakest first.
          </p>
        </div>
        <BenchmarkPicker averageWpm={report?.averageWpm ?? null} />
      </div>

      {loading ? (
        <div className="h-72 animate-pulse rounded-lg bg-surface-muted" aria-hidden="true" />
      ) : error ? (
        <p className="py-8 text-center text-sm text-error" role="alert">
          Couldn&apos;t load your keys: {error}
        </p>
      ) : !chosen ? (
        <p className="py-8 text-center text-sm text-fg-muted">
          Take a one-minute test and your keys show up here, weakest first. A key is rated after{" "}
          {KEY_MIN_PRESSES} presses.
        </p>
      ) : (
        <>
          <div>
            <div className="pr-rating-bar" aria-hidden="true">
              {counts
                .filter((entry) => entry.count > 0)
                .map((entry) => (
                  <span
                    key={entry.rating}
                    data-rating={entry.rating}
                    style={{ flexGrow: entry.count }}
                  />
                ))}
            </div>
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
              {counts.map((entry) => (
                <li key={entry.rating} className="flex items-center gap-1.5">
                  <Rating rating={entry.rating} />
                  <span className="font-semibold tabular-nums">{entry.count}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="min-w-0">
              <table className="pr-key-table">
                <thead>
                  <tr>
                    <th scope="col">Key</th>
                    <th scope="col">Rating</th>
                    <th scope="col">Accuracy</th>
                    <th scope="col">Response</th>
                    <th scope="col" data-wide="">
                      Speed
                    </th>
                    <th scope="col" data-wide="">
                      Errors
                    </th>
                    <th scope="col" data-wide="">
                      Consistency
                    </th>
                    <th scope="col" data-wide="">
                      Change
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((key) => {
                    const change = keyChange(key);
                    const name = key.key.toUpperCase();
                    return (
                      <tr key={key.key} data-on={key.key === chosen.key ? "" : undefined}>
                        <th scope="row">
                          <button
                            type="button"
                            className="pr-key-pick"
                            aria-pressed={key.key === chosen.key}
                            aria-label={`Details for ${name}`}
                            onClick={() => {
                              setPicked(key.key);
                            }}
                          >
                            {name}
                          </button>
                        </th>
                        <td>
                          <Rating rating={key.rating} />
                        </td>
                        <td>{share(key.current.accuracy)}</td>
                        <td>{ms(key.current.responseMs)}</td>
                        <td data-wide="">{Math.round(key.keyWpm)} wpm</td>
                        <td data-wide="">{key.current.errors}</td>
                        <td data-wide="">
                          {key.current.consistency === null ? "–" : share(key.current.consistency)}
                        </td>
                        <td data-wide="">
                          {change === null ? (
                            <span className="text-fg-muted" title="Not enough earlier typing yet">
                              –
                            </span>
                          ) : (
                            <span
                              className={
                                change.direction === "better"
                                  ? "text-success"
                                  : change.direction === "worse"
                                    ? "text-error"
                                    : "text-fg-muted"
                              }
                            >
                              {change.direction === "better"
                                ? "Better"
                                : change.direction === "worse"
                                  ? "Worse"
                                  : "Steady"}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                {rated.length > FIRST_ROWS && (
                  <button
                    type="button"
                    className="pr-pill"
                    aria-expanded={all}
                    onClick={() => {
                      setAll((shown) => !shown);
                    }}
                  >
                    {all ? "Show fewer" : `Show all ${String(rated.length)} keys`}
                  </button>
                )}
                {unrated.length > 0 && (
                  <p className="text-xs text-fg-muted">
                    Too few presses to rate yet: {unrated.map((key) => key.toUpperCase()).join(" ")}
                  </p>
                )}
              </div>
            </div>
            <KeyDetail item={chosen} benchmark={benchmark} busy={busy} onDrill={onDrill} />
          </div>

          <details className="pr-how text-sm">
            <summary>
              <Icon name="help" className="size-4" /> How keys are rated
            </summary>
            <div className="mt-2 flex max-w-prose flex-col gap-2 text-fg-muted">
              <p>
                The benchmark is what people who type {benchmark.wpm} wpm usually manage: about{" "}
                {ms(benchmark.responseMs)} per key and {share(benchmark.accuracy)} right first time.
                It comes from a{" "}
                <a
                  href="https://doi.org/10.1145/3173574.3174220"
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-2 hover:text-fg"
                >
                  study of 168,960 typists
                </a>
                .
              </p>
              <p>
                Excellent meets it. Good is up to {ms(benchmark.responseStepMs)} slower or{" "}
                {benchmark.accuracyStep.toFixed(1)} points less accurate, needs improvement is up to
                twice that, and weak is further off. The lower of the two decides.
              </p>
              <p>
                Your ordinary tests count, using each key&apos;s latest presses. Drills repeat a
                key, which makes it easier, so they show separately and don&apos;t change its
                rating.
              </p>
            </div>
          </details>
        </>
      )}
    </section>
  );
}
