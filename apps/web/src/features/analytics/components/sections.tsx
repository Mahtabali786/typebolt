"use client";

import {
  ERROR_KINDS,
  type AnalyticsFilters,
  type AnalyticsOverview,
  type ErrorKind,
  type KeyAnalytics,
} from "@typinglab/shared";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { BarList } from "@/components/charts/bar-list";
import { TrendChart } from "@/components/charts/trend-chart";
import { Button } from "@/components/ui/button";
import { useTypingPreferences } from "@/features/typing/hooks/use-typing-preferences";
import { errorMessage } from "@/lib/api-client";

import {
  useErrorAnalytics,
  useHistory,
  useKeyAnalytics,
  useOverview,
  usePersonalBests,
  useTypingDna,
} from "../api";
import { KeyHeatmap } from "./key-heatmap";

export function Panel({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-(--radius-card) border border-border bg-surface p-5 ${className ?? ""}`}
    >
      <h2 className="text-base font-semibold">{title}</h2>
      {description && <p className="mt-0.5 text-xs text-fg-muted">{description}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Skeleton({ height = "h-40" }: { height?: string }) {
  return (
    <div className={`${height} animate-pulse rounded-lg bg-surface-muted`} aria-hidden="true" />
  );
}

function Failed({ error }: { error: unknown }) {
  return <p className="text-sm text-error">Couldn&apos;t load this: {errorMessage(error)}</p>;
}

const round = (value: number | null | undefined, digits = 0) =>
  value === null || value === undefined ? "–" : value.toFixed(digits);
const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

// --- Typing DNA ----------------------------------------------------------------------------

const DIRECTION = {
  improving: { text: "Improving", tone: "text-success" },
  steady: { text: "Steady", tone: "text-fg" },
  declining: { text: "Slipping", tone: "text-warning" },
  "insufficient-data": { text: "Not enough data yet", tone: "text-fg-muted" },
} as const;

export function TypingDnaCard() {
  const dna = useTypingDna();
  return (
    <Panel title="Your Typing DNA" description="A profile of how you type, from the last 90 days.">
      {dna.isPending ? (
        <Skeleton />
      ) : dna.isError ? (
        <Failed error={dna.error} />
      ) : dna.data.tests === 0 ? (
        <p className="text-sm text-fg-muted">
          Complete a few tests while signed in and your profile appears here.
        </p>
      ) : (
        <div className="grid gap-6 md:grid-cols-[auto_1fr_1fr]">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm md:grid-cols-1">
            {[
              ["Average speed", `${round(dna.data.averageWpm)} wpm`],
              ["Accuracy", `${round(dna.data.averageAccuracy, 1)}%`],
              ["Consistency", `${round(dna.data.averageConsistency)}%`],
              ["Best", `${round(dna.data.bestWpm)} wpm`],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-fg-muted">{label}</dt>
                <dd className="text-xl font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
            <div>
              <dt className="text-xs text-fg-muted">Trend</dt>
              <dd
                className={`text-sm font-semibold ${DIRECTION[dna.data.improvement.direction].tone}`}
              >
                {DIRECTION[dna.data.improvement.direction].text}
                {dna.data.improvement.wpmPerWeek !== null &&
                  ` (${dna.data.improvement.wpmPerWeek > 0 ? "+" : ""}${dna.data.improvement.wpmPerWeek.toFixed(1)} wpm/week)`}
              </dd>
            </div>
          </dl>
          <div className="flex flex-col gap-5">
            <div>
              <h3 className="mb-2 text-xs font-medium text-fg-muted">Strongest keys</h3>
              <KeyChips
                keys={dna.data.strongestKeys}
                tone="success"
                empty="Needs more typing to judge."
              />
            </div>
            <div>
              <h3 className="mb-2 text-xs font-medium text-fg-muted">Weakest keys</h3>
              <KeyChips keys={dna.data.weakestKeys} tone="error" empty="No weak keys — nice." />
            </div>
          </div>
          <div>
            <h3 className="mb-2 text-xs font-medium text-fg-muted">Most common mistakes</h3>
            <BarList
              items={dna.data.commonErrors.map((error) => ({
                id: `${error.expected}>${error.typed}`,
                label: `${error.expected} → ${error.typed}`,
                value: error.count,
                display: `${String(error.count)}×`,
              }))}
              tone="error"
              empty="No repeated mistakes."
            />
          </div>
        </div>
      )}
    </Panel>
  );
}

function KeyChips({
  keys,
  tone,
  empty,
}: {
  keys: readonly KeyAnalytics[];
  tone: "success" | "error";
  empty: string;
}) {
  if (keys.length === 0) return <p className="text-sm text-fg-muted">{empty}</p>;
  return (
    <ul className="flex flex-wrap gap-2">
      {keys.map((key) => (
        <li
          key={key.key}
          title={`${key.accuracy.toFixed(1)}% · ${String(Math.round(key.averageLatencyMs))} ms`}
          className={`flex items-baseline gap-1.5 rounded-lg px-2.5 py-1 text-sm ${tone === "success" ? "bg-success/10" : "bg-error/10"}`}
        >
          <span className="font-mono font-semibold">{key.key}</span>
          <span className="text-xs text-fg-muted tabular-nums">{key.accuracy.toFixed(0)}%</span>
        </li>
      ))}
    </ul>
  );
}

// --- Overview --------------------------------------------------------------------------------

function Delta({
  current,
  previous,
  unit,
  digits = 1,
}: {
  current: number | null;
  previous: number | null | undefined;
  unit: string;
  digits?: number;
}) {
  if (current === null || previous === null || previous === undefined) return null;
  const change = current - previous;
  if (Math.abs(change) < 10 ** -digits)
    return <span className="text-xs text-fg-muted">no change</span>;
  return (
    <span className={`text-xs ${change > 0 ? "text-success" : "text-warning"}`}>
      {change > 0 ? "↑" : "↓"} {Math.abs(change).toFixed(digits)}
      {unit} vs previous
    </span>
  );
}

function Tile({ label, value, children }: { label: string; value: string; children?: ReactNode }) {
  return (
    <div className="rounded-(--radius-card) border border-border bg-surface p-4">
      <p className="text-xs text-fg-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      <div className="mt-0.5 min-h-4">{children}</div>
    </div>
  );
}

const WPM_SERIES = [
  { key: "wpm", label: "wpm", stroke: "stroke-accent", fill: "fill-accent", swatch: "bg-accent" },
  {
    key: "raw",
    label: "raw",
    stroke: "stroke-chart-raw",
    fill: "fill-chart-raw",
    swatch: "bg-chart-raw",
  },
] as const;
const ACCURACY_SERIES = [
  {
    key: "accuracy",
    label: "accuracy",
    stroke: "stroke-accent",
    fill: "fill-accent",
    swatch: "bg-accent",
  },
] as const;

function bucketLabel(overview: AnalyticsOverview) {
  return (date: string) => {
    const day = new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    return overview.bucket === "week" ? `Week of ${day}` : day;
  };
}

export function OverviewSection({ filters }: { filters: AnalyticsFilters }) {
  const overview = useOverview(filters);
  if (overview.isPending) return <Skeleton height="h-72" />;
  if (overview.isError) return <Failed error={overview.error} />;
  const { current, previous, timeline, characters, consistencyBands, wpmPerWeek } = overview.data;
  const totalChars =
    characters.correct + characters.incorrect + characters.extra + characters.missed;

  if (current.tests === 0) {
    return (
      <Panel title="No tests in this period">
        <p className="text-sm text-fg-muted">Results you complete while signed in appear here.</p>
        <Link
          href="/typing-test"
          className="mt-3 inline-block text-sm font-medium text-accent hover:underline"
        >
          Take a test →
        </Link>
      </Panel>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <Tile label="Tests" value={String(current.tests)}>
          {previous && <span className="text-xs text-fg-muted">{previous.tests} before</span>}
        </Tile>
        <Tile label="Average speed" value={`${round(current.averageWpm)} wpm`}>
          <Delta current={current.averageWpm} previous={previous?.averageWpm} unit=" wpm" />
        </Tile>
        <Tile label="Accuracy" value={`${round(current.averageAccuracy, 1)}%`}>
          <Delta current={current.averageAccuracy} previous={previous?.averageAccuracy} unit="%" />
        </Tile>
        <Tile label="Consistency" value={`${round(current.averageConsistency)}%`}>
          <Delta
            current={current.averageConsistency}
            previous={previous?.averageConsistency}
            unit="%"
            digits={0}
          />
        </Tile>
        <Tile label="Best" value={`${round(current.bestWpm)} wpm`} />
        <Tile
          label="Trend"
          value={wpmPerWeek === null ? "–" : `${wpmPerWeek > 0 ? "+" : ""}${wpmPerWeek.toFixed(1)}`}
        >
          <span className="text-xs text-fg-muted">
            {wpmPerWeek === null ? "needs more tests" : "wpm per week"}
          </span>
        </Tile>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Speed over time" description={`Average per ${overview.data.bucket}.`}>
          <TrendChart
            title="WPM and raw WPM"
            series={WPM_SERIES}
            points={timeline.map((point) => ({
              date: point.date,
              values: { wpm: point.averageWpm, raw: point.averageRawWpm },
            }))}
            format={(value) => value.toFixed(0)}
            bucketLabel={bucketLabel(overview.data)}
          />
        </Panel>
        <Panel title="Accuracy over time" description={`Average per ${overview.data.bucket}.`}>
          <TrendChart
            title="Accuracy"
            series={ACCURACY_SERIES}
            points={timeline.map((point) => ({
              date: point.date,
              values: { accuracy: point.averageAccuracy },
            }))}
            format={(value) => `${value.toFixed(1)}%`}
            ceiling={100}
            bucketLabel={bucketLabel(overview.data)}
          />
        </Panel>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel
          title="Speed consistency"
          description="How even your speed is within each test (100% = perfectly steady). Tests per band."
        >
          <BarList
            monoLabels={false}
            items={consistencyBands.map((band) => ({
              id: String(band.from),
              label: `${String(band.from)}–${String(band.to)}%`,
              value: band.tests,
              display: `${String(band.tests)} tests`,
            }))}
            empty="No tests."
          />
          <p className="mt-4 text-xs text-fg-muted">
            Average {round(current.averageConsistency)}%. Steadier rhythm usually raises speed:
            practise at a pace you can hold.
          </p>
        </Panel>
        <Panel
          title="Correct vs incorrect characters"
          description="Every character you left on screen, this period."
        >
          <div
            className="flex h-4 overflow-hidden rounded-full bg-surface-muted"
            role="img"
            aria-label={`${String(characters.correct)} correct, ${String(characters.incorrect)} incorrect, ${String(characters.extra)} extra, ${String(characters.missed)} missed`}
          >
            {(
              [
                ["correct", characters.correct, "bg-success"],
                ["incorrect", characters.incorrect, "bg-error"],
                ["extra", characters.extra, "bg-warning"],
                ["missed", characters.missed, "bg-fg-subtle"],
              ] as const
            ).map(([name, count, color]) =>
              count > 0 ? (
                <span
                  key={name}
                  className={`${color} border-e-2 border-surface last:border-e-0`}
                  style={{ width: `${String((count / totalChars) * 100)}%` }}
                />
              ) : null,
            )}
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
            {(
              [
                ["Correct", characters.correct, "bg-success"],
                ["Incorrect", characters.incorrect, "bg-error"],
                ["Extra", characters.extra, "bg-warning"],
                ["Missed", characters.missed, "bg-fg-subtle"],
              ] as const
            ).map(([label, count, color]) => (
              <div key={label} className="flex items-center justify-between gap-2">
                <dt className="inline-flex items-center gap-2 text-fg-muted">
                  <span className={`size-2 rounded-full ${color}`} aria-hidden="true" />
                  {label}
                </dt>
                <dd className="tabular-nums">
                  {count.toLocaleString()}{" "}
                  <span className="text-fg-subtle">
                    ({((count / Math.max(1, totalChars)) * 100).toFixed(1)}%)
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>
    </div>
  );
}

// --- Keys and letter pairs --------------------------------------------------------------------

const keyItems = (keys: readonly KeyAnalytics[], by: "errors" | "latency" | "accuracy") =>
  keys.map((key) => ({
    id: key.key,
    label: key.key === " " ? "space" : key.key,
    value:
      by === "latency" ? key.averageLatencyMs : by === "errors" ? 100 - key.accuracy : key.accuracy,
    display:
      by === "latency"
        ? `${String(Math.round(key.averageLatencyMs))} ms`
        : `${key.accuracy.toFixed(1)}%`,
    hint: `${String(key.presses)} presses`,
  }));

export function KeysSection({ filters }: { filters: AnalyticsFilters }) {
  const keys = useKeyAnalytics(filters);
  const { preferences } = useTypingPreferences();
  if (keys.isPending) return <Skeleton height="h-80" />;
  if (keys.isError) return <Failed error={keys.error} />;

  const typed = keys.data.keys.filter((key) => key.key.trim() !== "" && key.presses >= 5);
  const mistyped = [...typed]
    .filter((key) => key.errors > 0)
    .sort((a, b) => a.accuracy - b.accuracy)
    .slice(0, 6);
  const slowest = [...typed].sort((a, b) => b.averageLatencyMs - a.averageLatencyMs).slice(0, 6);

  return (
    <div className="flex flex-col gap-5">
      <Panel
        title="Keyboard heatmap"
        description="Accuracy, speed and usage of every key in this period."
      >
        {keys.data.keys.length === 0 ? (
          <p className="text-sm text-fg-muted">No keystrokes in this period.</p>
        ) : (
          <KeyHeatmap keys={keys.data.keys} layout={preferences.keyboardLayout} />
        )}
      </Panel>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Most mistyped keys" description="Lowest accuracy (at least 5 presses).">
          <BarList
            items={keyItems(mistyped, "errors")}
            tone="error"
            empty="No mistyped keys in this period."
          />
        </Panel>
        <Panel title="Slowest keys" description="Average time before each key.">
          <BarList
            items={keyItems(slowest, "latency")}
            tone="warning"
            empty="Not enough data yet."
          />
        </Panel>
        <Panel
          title="Weak letter combinations"
          description="Pairs typed together with the lowest accuracy."
        >
          <BarList
            items={keyItems(keys.data.weakBigrams, "errors")}
            tone="error"
            empty="No weak pairs — or not enough data yet."
          />
        </Panel>
        <Panel
          title="Slow letter combinations"
          description="Pairs with the slowest transition between keys."
        >
          <BarList
            items={keyItems(keys.data.slowBigrams, "latency")}
            tone="warning"
            empty="Not enough data yet."
          />
        </Panel>
      </div>
    </div>
  );
}

// --- Error patterns ---------------------------------------------------------------------------

const KIND_LABEL: Record<ErrorKind, string> = {
  substitution: "Wrong letter",
  transposition: "Swapped letters",
  omission: "Missing letters",
  insertion: "Extra letters",
  capitalization: "Capitalisation",
  mixed: "Several mistakes",
};

export function ErrorsSection({ filters }: { filters: AnalyticsFilters }) {
  const errors = useErrorAnalytics(filters);
  if (errors.isPending) return <Skeleton />;
  if (errors.isError) return <Failed error={errors.error} />;
  const { kinds, substitutions, words, analysed } = errors.data;
  const counts = new Map(kinds.map((entry) => [entry.kind, entry.count]));

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <Panel
        title="Common error patterns"
        description={`From your ${String(analysed)} most recent word mistakes.`}
      >
        <BarList
          monoLabels={false}
          items={ERROR_KINDS.filter((kind) => (counts.get(kind) ?? 0) > 0).map((kind) => ({
            id: kind,
            label: KIND_LABEL[kind],
            value: counts.get(kind) ?? 0,
            display: String(counts.get(kind) ?? 0),
          }))}
          tone="error"
          empty="No mistakes in this period."
        />
      </Panel>
      <Panel title="Letters you swap" description="Typed instead of the expected letter.">
        <BarList
          items={substitutions.map((entry) => ({
            id: `${entry.expected}>${entry.typed}`,
            label: `${entry.expected} → ${entry.typed}`,
            value: entry.count,
            display: `${String(entry.count)}×`,
          }))}
          tone="error"
          empty="No repeated letter swaps."
        />
      </Panel>
      <Panel title="Weak words" description="Words you get wrong most often.">
        <BarList
          items={words.map((entry) => ({
            id: entry.word,
            label: entry.word,
            value: entry.count,
            display: `${String(entry.count)}×`,
          }))}
          tone="error"
          empty="No repeated word mistakes."
        />
      </Panel>
    </div>
  );
}

// --- Records and history ----------------------------------------------------------------------

export function RecordsSection({ filters }: { filters: AnalyticsFilters }) {
  const bests = usePersonalBests();
  const [page, setPage] = useState(1);
  const history = useHistory(page, filters.mode);

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Panel title="Personal bests" description="Your best verified result for each test setup.">
        {bests.isPending ? (
          <Skeleton />
        ) : bests.isError ? (
          <Failed error={bests.error} />
        ) : bests.data.length === 0 ? (
          <p className="text-sm text-fg-muted">No records yet.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-fg-muted">
              <tr>
                <th scope="col" className="pb-2 font-normal">
                  Test
                </th>
                <th scope="col" className="pb-2 text-end font-normal">
                  WPM
                </th>
                <th scope="col" className="pb-2 text-end font-normal">
                  Acc
                </th>
                <th scope="col" className="pb-2 text-end font-normal">
                  Date
                </th>
              </tr>
            </thead>
            <tbody>
              {bests.data
                .filter((best) => !filters.mode || best.mode === filters.mode)
                .slice(0, 12)
                .map((best) => (
                  <tr key={best.configKey} className="border-t border-border">
                    <td className="py-2 pe-3">{best.label}</td>
                    <td className="py-2 text-end font-semibold tabular-nums">
                      {Math.round(best.wpm)}
                    </td>
                    <td className="py-2 text-end tabular-nums">{best.accuracy.toFixed(1)}%</td>
                    <td className="py-2 text-end text-fg-muted">{formatDate(best.achievedAt)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        )}
      </Panel>
      <Panel title="History" description="Your recent tests, newest first.">
        {history.isPending ? (
          <Skeleton />
        ) : history.isError ? (
          <Failed error={history.error} />
        ) : history.data.items.length === 0 ? (
          <p className="text-sm text-fg-muted">No tests yet.</p>
        ) : (
          <>
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-fg-muted">
                <tr>
                  <th scope="col" className="pb-2 font-normal">
                    Mode
                  </th>
                  <th scope="col" className="pb-2 text-end font-normal">
                    WPM
                  </th>
                  <th scope="col" className="pb-2 text-end font-normal">
                    Acc
                  </th>
                  <th scope="col" className="pb-2 text-end font-normal">
                    Consistency
                  </th>
                  <th scope="col" className="pb-2 text-end font-normal">
                    When
                  </th>
                </tr>
              </thead>
              <tbody>
                {history.data.items.map((attempt) => (
                  <tr key={attempt.id} className="border-t border-border">
                    <td className="py-2 pe-3 capitalize">
                      {attempt.mode.toLowerCase()}
                      {attempt.durationSeconds
                        ? ` ${String(attempt.durationSeconds)}`
                        : attempt.wordCount
                          ? ` ${String(attempt.wordCount)}`
                          : ""}
                    </td>
                    <td className="py-2 text-end font-semibold tabular-nums">
                      {round(attempt.result?.wpm)}
                    </td>
                    <td className="py-2 text-end tabular-nums">
                      {round(attempt.result?.accuracy, 1)}%
                    </td>
                    <td className="py-2 text-end tabular-nums">
                      {round(attempt.result?.consistency)}%
                    </td>
                    <td className="py-2 text-end text-fg-muted">
                      {formatDate(attempt.completedAt ?? attempt.startedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-3 flex items-center justify-between text-xs text-fg-muted">
              <span>
                Page {history.data.pagination.page} of{" "}
                {Math.max(1, history.data.pagination.totalPages)} ·{" "}
                {history.data.pagination.totalItems} tests
              </span>
              <span className="flex gap-2">
                <Button
                  variant="ghost"
                  className="h-7 px-2 text-xs"
                  disabled={page <= 1}
                  onClick={() => {
                    setPage(page - 1);
                  }}
                >
                  Previous
                </Button>
                <Button
                  variant="ghost"
                  className="h-7 px-2 text-xs"
                  disabled={page >= history.data.pagination.totalPages}
                  onClick={() => {
                    setPage(page + 1);
                  }}
                >
                  Next
                </Button>
              </span>
            </div>
          </>
        )}
      </Panel>
    </div>
  );
}
