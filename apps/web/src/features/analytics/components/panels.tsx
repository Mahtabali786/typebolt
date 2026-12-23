"use client";

import type {
  AnalyticsErrors,
  AnalyticsFilters,
  AnalyticsKeys,
  AnalyticsOverview,
  KeyAnalytics,
  KeyImpactSummary,
  PeriodStats,
  TypingDna,
} from "@typinglab/shared";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";

import { KeyImpactChart } from "@/features/typing/components/key-impact-chart";
import { useTypingPreferences } from "@/features/typing/hooks/use-typing-preferences";
import { errorMessage } from "@/lib/api-client";
import { cx } from "@/lib/cx";

import { useHistory } from "../api";
import {
  byPhysicalKey,
  HEAT_METRICS,
  intensities,
  MIN_PRESSES,
  type HeatMetric,
} from "../lib/heatmap";
import { chartPoints, sparkValues } from "../lib/points";
import { Donut, LineChart, Sparkline } from "./charts";
import { ACCURACY_BANDS, HeatmapBoard } from "./heatmap-board";
import { Icon, type IconName } from "./icons";

// --- Formatting ----------------------------------------------------------------------------

export const fixed = (value: number | null | undefined, digits = 0) =>
  value === null || value === undefined ? "–" : value.toFixed(digits);

/** "2m 14s", "3h 05m", "48s". */
export function duration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = total % 60;
  if (hours > 0) return `${String(hours)}h ${String(minutes).padStart(2, "0")}m`;
  if (minutes > 0) return `${String(minutes)}:${String(rest).padStart(2, "0")}`;
  return `${String(rest)}s`;
}

const keyName = (key: string) => (key === " " ? "␣" : key.toUpperCase());
const errorRate = (key: KeyAnalytics) => (key.presses > 0 ? (100 * key.errors) / key.presses : 0);

/** A bucket's label: weekday for a week of days, else "12 Dec". */
export function bucketLabel(overview: AnalyticsOverview, date: string): string {
  const day = new Date(`${date}T00:00:00`);
  if (overview.bucket === "day" && overview.range === "7d") {
    return day.toLocaleDateString(undefined, { weekday: "short" });
  }
  return day.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

// --- Building blocks -----------------------------------------------------------------------

export function Card({
  title,
  icon,
  aside,
  className,
  children,
}: {
  title?: ReactNode;
  icon?: IconName;
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cx("an-card flex min-w-0 flex-col gap-3 p-4", className)}>
      {(title ?? aside) && (
        <header className="flex flex-wrap items-center justify-between gap-2">
          {title && (
            <h2 className="flex items-center gap-2 text-sm font-bold">
              {icon && <Icon name={icon} className="size-4 text-(--an)" />}
              {title}
            </h2>
          )}
          {aside}
        </header>
      )}
      {children}
    </section>
  );
}

export function Delta({
  value,
  unit = "",
  digits = 1,
  invert = false,
  format,
}: {
  value: number | null;
  unit?: string;
  digits?: number;
  /** For measures where lower is better. */
  invert?: boolean;
  /** Formats the size of the change, e.g. as a duration. */
  format?: (magnitude: number) => string;
}) {
  if (value === null || !Number.isFinite(value) || Math.abs(value) < 10 ** -digits / 2) {
    return <span className="text-[11px] text-fg-muted">no change</span>;
  }
  const good = invert ? value < 0 : value > 0;
  return (
    <span
      className={cx(
        "inline-flex items-center gap-0.5 text-[11px] font-semibold tabular-nums",
        good ? "text-(--an-up)" : "text-error",
      )}
    >
      <Icon name={value > 0 ? "up" : "down"} className="size-3" />
      {value > 0 ? "+" : "−"}
      {format ? format(Math.abs(value)) : Math.abs(value).toFixed(digits)}
      {unit}
    </span>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-6 text-center text-sm text-fg-muted">{children}</p>;
}

export function Failed({ error }: { error: unknown }) {
  return <p className="text-sm text-error">{errorMessage(error)}</p>;
}

export function Loading({ className = "h-32" }: { className?: string }) {
  return <div className={cx("animate-pulse rounded-xl bg-surface-muted", className)} />;
}

/** A ranked list: label, bar, value. */
function RankBars({
  rows,
  numbered = true,
}: {
  rows: readonly { label: ReactNode; share: number; value: string; title?: string }[];
  numbered?: boolean;
}) {
  return (
    <ol className="flex flex-col gap-2.5">
      {rows.map((row, index) => (
        <li key={index} className="flex items-center gap-3 text-xs" title={row.title}>
          {numbered && <span className="w-3 text-fg-muted tabular-nums">{index + 1}</span>}
          <span className="w-7 shrink-0 font-semibold">{row.label}</span>
          <span className="an-bar flex-1">
            <span style={{ width: `${String(Math.max(4, row.share * 100))}%` }} />
          </span>
          <span className="w-14 shrink-0 text-end font-medium tabular-nums">{row.value}</span>
        </li>
      ))}
    </ol>
  );
}

function Chips({
  items,
  empty,
}: {
  items: readonly { label: string; title?: string }[];
  empty: string;
}) {
  if (items.length === 0) return <p className="text-xs text-fg-muted">{empty}</p>;
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((item) => (
        <li key={item.label} className="an-chip" title={item.title}>
          {item.label}
        </li>
      ))}
    </ul>
  );
}

// --- Typing DNA ----------------------------------------------------------------------------

function DnaEmblem() {
  return (
    <div className="relative grid size-24 shrink-0 place-items-center" aria-hidden="true">
      <span className="absolute inset-0 rounded-full border-[6px] border-(--an-soft)" />
      <span className="absolute inset-2 rotate-45 rounded-full border-[5px] border-transparent border-t-(--an) border-r-(--an)" />
      <span className="absolute inset-5 grid place-items-center rounded-full bg-(--an) text-accent-fg shadow-[0_8px_20px_-8px_var(--an)]">
        <Icon name="bolt" className="size-6" filled />
      </span>
    </div>
  );
}

export function DnaCard({
  dna,
  overview,
}: {
  dna: TypingDna;
  overview: AnalyticsOverview | undefined;
}) {
  const trend = dna.improvement.wpmPerWeek;
  const figures = [
    { value: fixed(dna.averageWpm), unit: "WPM", label: "Average" },
    { value: `${fixed(dna.averageAccuracy, 1)}%`, unit: "Accuracy" },
    { value: `${fixed(dna.averageConsistency)}%`, unit: "Consistency" },
    { value: fixed(dna.bestWpm), unit: "WPM", label: "Best" },
  ];
  return (
    <section className="an-card grid gap-5 p-5 md:grid-cols-[auto_1fr] md:items-center 2xl:grid-cols-[12rem_minmax(0,1fr)_14rem_16rem]">
      <div className="flex items-center gap-4 md:flex-col md:items-start">
        <div>
          <h2 className="text-base font-bold">Your Typing DNA</h2>
          <p className="text-xs text-fg-muted">
            A profile of your typing over the last 90 days ({dna.tests} tests)
          </p>
        </div>
        <DnaEmblem />
      </div>
      {/*
        The figures wrap onto two rows when their column is narrow instead of running into one
        another. Every figure has a divider on its left; the wrapper clips the ones that start
        a row (the list is shifted left under its edge).
      */}
      <div className="min-w-0 overflow-hidden 2xl:border-x 2xl:border-border 2xl:px-5">
        <dl className="-ms-4 grid grid-cols-[repeat(auto-fit,minmax(7.5rem,1fr))] gap-y-4">
          {figures.map((figure, index) => (
            <div
              key={figure.unit + String(index)}
              className="flex min-w-0 flex-col border-s border-border ps-4"
            >
              <dd className="text-2xl font-bold tracking-tight whitespace-nowrap tabular-nums xl:text-[1.75rem]">
                {figure.value}
              </dd>
              <dt className="text-sm font-medium">
                {figure.unit}
                {figure.label && (
                  <span className="block text-xs font-normal text-fg-muted">{figure.label}</span>
                )}
              </dt>
            </div>
          ))}
        </dl>
      </div>
      <div className="flex flex-col gap-1">
        <p className="flex items-center gap-2 text-2xl font-bold text-(--an) tabular-nums">
          <Icon name="trend" className="size-5" />
          {trend === null ? "–" : `${trend > 0 ? "+" : ""}${trend.toFixed(1)}`}
        </p>
        <p className="text-sm font-medium">WPM / week</p>
        <Sparkline
          values={
            overview
              ? sparkValues(
                  overview,
                  (test) => test.wpm,
                  (point) => point.averageWpm,
                )
              : []
          }
          className="h-16 w-full"
        />
        {trend === null && (
          <p className="text-[11px] text-fg-muted">A trend needs a few more days of tests.</p>
        )}
      </div>
      <div className="flex flex-col gap-3 md:border-s md:border-border md:ps-5">
        <h3 className="text-sm font-bold">Most Common Mistakes</h3>
        <Chips
          items={dna.commonErrors.slice(0, 5).map((error) => ({
            label:
              error.expected.length === 1
                ? `${keyName(error.expected)} → ${keyName(error.typed)}`
                : `${error.expected} → ${error.typed}`,
            title: `You typed “${error.typed}” for “${error.expected}” ${String(error.count)} times`,
          }))}
          empty="No repeated mistakes yet."
        />
      </div>
    </section>
  );
}

// --- KPI cards -----------------------------------------------------------------------------

function diff(current: number | null, previous: number | null | undefined) {
  return current === null || previous === null || previous === undefined
    ? null
    : current - previous;
}

export function KpiCards({ overview }: { overview: AnalyticsOverview }) {
  const { current, previous } = overview;
  const wpm = sparkValues(
    overview,
    (test) => test.wpm,
    (point) => point.averageWpm,
  );
  // Best speed so far after each test: a staircase that steps up with every new best.
  const best = wpm.reduce<number[]>((acc, value) => [...acc, Math.max(acc.at(-1) ?? 0, value)], []);
  const p: Partial<PeriodStats> = previous ?? {};
  const cards: {
    icon: IconName;
    value: string;
    unit?: string;
    label: string;
    delta: ReactNode;
    series: number[];
  }[] = [
    {
      icon: "bolt",
      value: fixed(current.averageWpm),
      unit: "WPM",
      label: "Average speed",
      delta: <Delta value={diff(current.averageWpm, p.averageWpm)} />,
      series: wpm,
    },
    {
      icon: "target",
      value: `${fixed(current.averageAccuracy, 1)}%`,
      label: "Accuracy",
      delta: <Delta value={diff(current.averageAccuracy, p.averageAccuracy)} unit="%" />,
      series: sparkValues(
        overview,
        (test) => test.accuracy,
        (point) => point.averageAccuracy,
      ),
    },
    {
      icon: "trophy",
      value: fixed(current.bestWpm),
      unit: "WPM",
      label: "Best speed",
      delta: <Delta value={diff(current.bestWpm, p.bestWpm)} />,
      series: best,
    },
    {
      icon: "clock",
      value: duration(current.typingSeconds),
      label: `Typing time · ${String(current.tests)} tests`,
      delta: (
        <Delta
          value={previous ? current.typingSeconds - previous.typingSeconds : null}
          format={duration}
        />
      ),
      // Minutes typed, adding up test by test.
      series: sparkValues(
        overview,
        (test) => test.seconds,
        (point) => point.tests,
      ).reduce<number[]>((acc, value) => [...acc, (acc.at(-1) ?? 0) + value], []),
    },
    {
      icon: "bars",
      value: `${fixed(current.averageConsistency, 1)}%`,
      label: "Consistency",
      delta: <Delta value={diff(current.averageConsistency, p.averageConsistency)} unit="%" />,
      series: sparkValues(
        overview,
        (test) => test.consistency,
        (point) => point.averageConsistency,
      ),
    },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
      {cards.map((card) => (
        // Stacked: label, the figure and its change, then the trend across the full width,
        // so the numbers never have to squeeze in beside the chart.
        <div key={card.label} className="an-card flex min-w-0 flex-col gap-2 p-4">
          <p className="flex items-center gap-2 text-xs font-medium text-fg-muted">
            <Icon name={card.icon} className="size-4 shrink-0 text-(--an)" />
            <span className="truncate">{card.label}</span>
          </p>
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <p className="text-2xl font-bold tracking-tight whitespace-nowrap tabular-nums">
              {card.value}
              {card.unit && <span className="ms-1 text-xs font-semibold">{card.unit}</span>}
            </p>
            {card.delta}
          </div>
          <Sparkline values={card.series} className="mt-auto h-10 w-full" />
        </div>
      ))}
    </div>
  );
}

// --- Charts --------------------------------------------------------------------------------

function Legend({ items }: { items: readonly { label: string; color: string }[] }) {
  return (
    <div className="flex gap-4 text-xs text-fg-muted">
      {items.map((item) => (
        <span key={item.label} className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full" style={{ background: item.color }} />
          {item.label}
        </span>
      ))}
    </div>
  );
}

export function SpeedChart({ overview }: { overview: AnalyticsOverview }) {
  const { points } = chartPoints(overview, (date) => bucketLabel(overview, date));
  const labels = points.map((point) => point.label);
  return (
    <Card
      title="WPM vs Raw WPM"
      icon="bars"
      aside={
        <Legend
          items={[
            { label: "WPM", color: "var(--an)" },
            { label: "Raw WPM", color: "var(--an-2)" },
          ]}
        />
      }
    >
      {overview.timeline.length === 0 ? (
        <Empty>No tests in this period yet.</Empty>
      ) : (
        <LineChart
          title="WPM and raw WPM over time"
          labels={labels}
          format={(value) => String(Math.round(value))}
          series={[
            {
              label: "Raw WPM",
              color: "var(--an-2)",
              values: points.map((point) => point.rawWpm),
            },
            {
              label: "WPM",
              color: "var(--an)",
              values: points.map((point) => point.wpm),
              area: true,
            },
          ]}
        />
      )}
    </Card>
  );
}

export function AccuracyChart({ overview }: { overview: AnalyticsOverview }) {
  const { points } = chartPoints(overview, (date) => bucketLabel(overview, date));
  const labels = points.map((point) => point.label);
  return (
    <Card
      title="Accuracy Over Time"
      icon="target"
      aside={<Legend items={[{ label: "Accuracy", color: "var(--an)" }]} />}
    >
      {overview.timeline.length === 0 ? (
        <Empty>No tests in this period yet.</Empty>
      ) : (
        <LineChart
          title="Accuracy over time"
          labels={labels}
          format={(value) => `${String(Math.round(value))}%`}
          ceiling={100}
          series={[
            {
              label: "Accuracy",
              color: "var(--an)",
              values: points.map((point) => point.accuracy),
              area: true,
            },
          ]}
        />
      )}
    </Card>
  );
}

export function ConsistencyCard({ overview }: { overview: AnalyticsOverview }) {
  const total = overview.consistencyBands.reduce((sum, band) => sum + band.tests, 0);
  const bands = [...overview.consistencyBands].sort((a, b) => b.from - a.from);
  return (
    <Card title="Speed Consistency Distribution" icon="bars">
      {total === 0 ? (
        <Empty>No tests in this period yet.</Empty>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {bands.map((band) => {
            const share = band.tests / total;
            return (
              <li key={band.from} className="flex items-center gap-3 text-xs">
                <span className="w-16 shrink-0 text-fg-muted tabular-nums">
                  {band.from === 0
                    ? `< ${String(band.to)}%`
                    : `${String(band.from)}–${String(band.to)}%`}
                </span>
                <span className="an-bar flex-1">
                  <span style={{ width: `${String(share * 100)}%` }} />
                </span>
                <span className="w-12 text-end font-medium tabular-nums">
                  {(share * 100).toFixed(1)}%
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

export function CharactersCard({ overview }: { overview: AnalyticsOverview }) {
  const { correct, incorrect, extra, missed } = overview.characters;
  const wrong = incorrect + extra + missed;
  const total = correct + wrong;
  const share = total > 0 ? correct / total : 0;
  return (
    <Card title="Correct vs Incorrect Characters" icon="target">
      {total === 0 ? (
        <Empty>No characters typed in this period yet.</Empty>
      ) : (
        <div className="flex flex-wrap items-center gap-6">
          <Donut share={share} value={`${(share * 100).toFixed(1)}%`} caption="Correct" />
          <dl className="flex min-w-48 flex-1 flex-col gap-3 text-sm">
            {[
              { label: "Correct characters", value: correct, color: "var(--an)" },
              { label: "Incorrect characters", value: wrong, color: "var(--an-2)" },
            ].map((row) => (
              <div key={row.label} className="flex items-center gap-3">
                <span className="size-2.5 rounded-full" style={{ background: row.color }} />
                <dt className="flex-1">
                  {row.label}
                  <span className="block text-xs text-fg-muted tabular-nums">
                    {row.value.toLocaleString()}
                  </span>
                </dt>
                <dd className="text-lg font-bold tabular-nums">
                  {((row.value / total) * 100).toFixed(1)}%
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </Card>
  );
}

// --- Keys ----------------------------------------------------------------------------------

const METRIC_LABEL: Record<HeatMetric, string> = {
  mistakes: "Mistakes",
  speed: "Slow keys",
  usage: "Usage",
  strength: "Strong keys",
};

export function KeyboardCard({ keys }: { keys: AnalyticsKeys }) {
  const { preferences } = useTypingPreferences();
  const layout = preferences.keyboardLayout;
  const [metric, setMetric] = useState<HeatMetric>("mistakes");
  const stats = useMemo(() => byPhysicalKey(keys.keys, layout), [keys.keys, layout]);
  const heat = useMemo(() => intensities(stats, metric), [stats, metric]);
  const worst = useMemo(
    () =>
      [...stats.values()]
        .filter((stat) => stat.presses >= MIN_PRESSES)
        .sort((a, b) => a.accuracy - b.accuracy)[0]?.id ?? null,
    [stats],
  );
  const [picked, setPicked] = useState<string | null>(null);
  const selected = picked ?? worst;
  const detail = selected ? stats.get(selected) : undefined;
  const totalErrors = [...stats.values()].reduce((sum, stat) => sum + stat.errors, 0);

  return (
    <section className="an-card grid min-w-0 gap-5 p-5 lg:grid-cols-[minmax(0,1fr)_16rem]">
      <div className="flex min-w-0 flex-col gap-3">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <Icon name="keyboard" className="size-4 text-(--an)" />
            Keyboard Heatmap
          </h2>
          <div role="tablist" aria-label="Heatmap" className="flex flex-wrap gap-1">
            {HEAT_METRICS.map((value) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={metric === value}
                onClick={() => {
                  setMetric(value);
                }}
                className="an-tab rounded-lg px-2.5 py-1 text-xs font-medium text-fg-muted hover:text-fg"
              >
                {METRIC_LABEL[value]}
              </button>
            ))}
          </div>
        </header>
        <HeatmapBoard
          layout={layout}
          stats={stats}
          heat={heat}
          metric={metric}
          selected={selected}
          onSelect={setPicked}
        />
      </div>
      <div className="flex flex-col gap-3 lg:border-s lg:border-border lg:ps-5" aria-live="polite">
        <h3 className="text-sm font-bold">Key Details</h3>
        {detail ? (
          <div className="flex items-start gap-3">
            <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-(--an-soft) text-2xl font-bold text-(--an)">
              {detail.chars.map(keyName)[0]}
            </span>
            <dl className="grid flex-1 gap-1.5 text-sm">
              <dt className="text-xs text-fg-muted">Accuracy</dt>
              <dd className="text-xl font-bold tabular-nums">{detail.accuracy.toFixed(1)}%</dd>
              <dt className="text-xs text-fg-muted">Avg. response time</dt>
              <dd className="font-semibold tabular-nums">
                {Math.round(detail.averageLatencyMs)} ms
              </dd>
              <dt className="text-xs text-fg-muted">Share of your mistakes</dt>
              <dd className="font-semibold tabular-nums">
                {totalErrors > 0 ? ((100 * detail.errors) / totalErrors).toFixed(1) : "0.0"}%
                <span className="ms-1 text-xs font-normal text-fg-muted">
                  ({detail.errors} of {detail.presses} presses)
                </span>
              </dd>
            </dl>
          </div>
        ) : (
          <p className="text-sm text-fg-muted">
            Type a few tests, then tap a key to see its numbers.
          </p>
        )}
        <div className="mt-auto flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-fg-muted">
          {metric === "mistakes" ? (
            ACCURACY_BANDS.map((band) => (
              <span key={band.label} className="inline-flex items-center gap-1">
                <span
                  className="size-2.5 rounded-full"
                  style={{
                    background: `color-mix(in srgb, var(--an) ${String(band.mix)}%, var(--tl-surface-muted))`,
                  }}
                />
                {band.label}
              </span>
            ))
          ) : (
            <span className="inline-flex items-center gap-2">
              Less
              <span
                className="h-2 w-24 rounded-full"
                style={{
                  background:
                    "linear-gradient(90deg, color-mix(in srgb, var(--an) 12%, var(--tl-surface-muted)), var(--an))",
                }}
              />
              More
            </span>
          )}
          <span>Keys need {MIN_PRESSES}+ presses to be coloured.</span>
        </div>
      </div>
    </section>
  );
}

/** What the period's wrong and slow keys cost in speed. */
export function KeyImpactCard({ impact }: { impact: KeyImpactSummary }) {
  return (
    <Card title="Speed lost per key" icon="target">
      <KeyImpactChart
        impact={impact}
        scope={impact.tests === 1 ? "1 test" : `your latest ${String(impact.tests)} tests`}
      />
    </Card>
  );
}

export function MistypedKeysCard({ keys }: { keys: AnalyticsKeys }) {
  const rows = keys.keys
    .filter((key) => key.presses >= MIN_PRESSES && key.errors > 0 && key.key !== " ")
    .sort((a, b) => errorRate(b) - errorRate(a))
    .slice(0, 5);
  const top = rows[0] ? errorRate(rows[0]) : 1;
  return (
    <Card title="Most Mistyped Keys">
      {rows.length === 0 ? (
        <Empty>No mistyped keys. Clean!</Empty>
      ) : (
        <RankBars
          rows={rows.map((key) => ({
            label: <span className="an-chip px-1.5 py-0.5">{keyName(key.key)}</span>,
            share: errorRate(key) / top,
            value: `${errorRate(key).toFixed(1)}%`,
            title: `${String(key.errors)} mistakes in ${String(key.presses)} presses`,
          }))}
        />
      )}
    </Card>
  );
}

export function SlowKeysCard({ keys }: { keys: AnalyticsKeys }) {
  const rows = keys.keys
    .filter((key) => key.presses >= MIN_PRESSES && key.key !== " ")
    .sort((a, b) => b.averageLatencyMs - a.averageLatencyMs)
    .slice(0, 5);
  const top = rows[0]?.averageLatencyMs ?? 1;
  return (
    <Card title="Slowest Keys">
      {rows.length === 0 ? (
        <Empty>Not enough keystrokes yet.</Empty>
      ) : (
        <RankBars
          rows={rows.map((key) => ({
            label: <span className="an-chip px-1.5 py-0.5">{keyName(key.key)}</span>,
            share: key.averageLatencyMs / top,
            value: `${String(Math.round(key.averageLatencyMs))} ms`,
          }))}
        />
      )}
    </Card>
  );
}

export function WeakPairsCard({ keys }: { keys: AnalyticsKeys }) {
  const rows = keys.weakBigrams.filter((pair) => pair.errors > 0).slice(0, 3);
  const top = rows[0] ? errorRate(rows[0]) : 1;
  return (
    <Card title="Weak Letter Combinations">
      {rows.length === 0 ? (
        <Empty>No weak pairs yet.</Empty>
      ) : (
        <RankBars
          rows={rows.map((pair) => ({
            label: pair.key,
            share: errorRate(pair) / top,
            value: `${errorRate(pair).toFixed(1)}%`,
          }))}
        />
      )}
    </Card>
  );
}

export function SlowPairsCard({ keys }: { keys: AnalyticsKeys }) {
  const rows = keys.slowBigrams.slice(0, 3);
  const top = rows[0]?.averageLatencyMs ?? 1;
  return (
    <Card title="Slowest Combinations">
      {rows.length === 0 ? (
        <Empty>Not enough keystrokes yet.</Empty>
      ) : (
        <RankBars
          rows={rows.map((pair) => ({
            label: pair.key,
            share: pair.averageLatencyMs / top,
            value: `${String(Math.round(pair.averageLatencyMs))} ms`,
          }))}
        />
      )}
    </Card>
  );
}

// --- Mistake patterns ----------------------------------------------------------------------

export function PatternsCard({ errors }: { errors: AnalyticsErrors }) {
  return (
    <Card title="Common Error Patterns" icon="repeat">
      <Chips
        items={errors.wordPatterns.slice(0, 4).map((pattern) => ({
          label: `${pattern.expected} → ${pattern.typed}`,
          title: `You typed “${pattern.typed}” for “${pattern.expected}” ${String(pattern.count)} times`,
        }))}
        empty="No repeated word mistakes."
      />
    </Card>
  );
}

export function SwapsCard({ errors }: { errors: AnalyticsErrors }) {
  return (
    <Card title="Letters You Swap" icon="swap">
      <Chips
        items={errors.substitutions.slice(0, 4).map((swap) => ({
          label: `${keyName(swap.expected)} ↔ ${keyName(swap.typed)}`,
          title: `You typed “${swap.typed}” for “${swap.expected}” ${String(swap.count)} times`,
        }))}
        empty="No swapped letters."
      />
    </Card>
  );
}

export function WeakWordsCard({ errors }: { errors: AnalyticsErrors }) {
  return (
    <Card title="Weak Words" icon="book">
      <Chips
        items={errors.words.slice(0, 5).map((word) => ({
          label: word.word,
          title: `${String(word.count)} mistakes`,
        }))}
        empty="No problem words."
      />
    </Card>
  );
}

// --- Records and history -------------------------------------------------------------------

export function BestsCard({ dna }: { dna: TypingDna }) {
  const { records } = dna;
  const items = [
    { label: "Best WPM", value: fixed(records.bestWpm), unit: "WPM" },
    { label: "Best Accuracy", value: `${fixed(records.bestAccuracy, 1)}%` },
    { label: "Highest Consistency", value: `${fixed(records.bestConsistency, 1)}%` },
    { label: "Time Typed", value: duration(records.typingSeconds) },
  ];
  return (
    <Card
      title={
        <>
          Personal Bests
          <span className="text-[11px] font-normal text-fg-muted">
            Your all-time records · {records.tests} tests
          </span>
        </>
      }
      icon="star"
    >
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {items.map((item) => (
          <div key={item.label} className="flex flex-col gap-1">
            <dt className="flex items-center gap-2 text-xs text-fg-muted">
              {item.label}
              <span className="hidden h-px flex-1 border-t border-dashed border-border sm:block" />
            </dt>
            <dd className="text-xl font-bold tabular-nums">
              {item.value}
              {item.unit && <span className="ms-1 text-xs font-semibold">{item.unit}</span>}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

const MODE_LABEL = {
  TIME: "Time",
  WORDS: "Words",
  QUOTE: "Paragraph",
  CODE: "Code",
  CUSTOM: "Custom",
  ZEN: "Zen",
} as Record<string, string>;

export function HistoryCard({ mode }: { mode: AnalyticsFilters["mode"] }) {
  const [all, setAll] = useState(false);
  const [page, setPage] = useState(1);
  const history = useHistory(all ? page : 1, mode);
  const rows = history.data?.items.slice(0, all ? undefined : 5) ?? [];
  return (
    <Card
      title={
        <>
          Recent History
          <span className="text-[11px] font-normal text-fg-muted">Your latest tests</span>
        </>
      }
      icon="history"
      aside={
        <button
          type="button"
          className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold hover:border-(--an) hover:text-(--an)"
          onClick={() => {
            setAll(!all);
            setPage(1);
          }}
        >
          {all ? "Show less" : "View all"}
          <Icon name="arrow" className="size-3.5" />
        </button>
      }
    >
      {history.isPending ? (
        <Loading className="h-24" />
      ) : history.error ? (
        <Failed error={history.error} />
      ) : rows.length === 0 ? (
        <Empty>No completed tests yet.</Empty>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[30rem] text-sm">
            <thead className="text-xs text-fg-muted">
              <tr className="text-start">
                <th className="py-1.5 text-start font-medium">Date</th>
                <th className="py-1.5 text-start font-medium">Mode</th>
                <th className="py-1.5 text-end font-medium">WPM</th>
                <th className="py-1.5 text-end font-medium">Accuracy</th>
                <th className="py-1.5 text-end font-medium">Length</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t border-border/70">
                  <td className="py-2">
                    <Link href={`/r/${row.id}`} className="hover:text-(--an) hover:underline">
                      {new Date(row.completedAt ?? row.startedAt).toLocaleDateString(undefined, {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </Link>
                  </td>
                  <td className="py-2">
                    <span className="an-chip py-0.5 text-(--an)">
                      {MODE_LABEL[row.mode.toUpperCase()] ?? row.mode}
                    </span>
                  </td>
                  <td className="py-2 text-end font-semibold tabular-nums">
                    {row.result ? Math.round(row.result.wpm) : "–"}
                  </td>
                  <td className="py-2 text-end tabular-nums">
                    {row.result ? `${row.result.accuracy.toFixed(1)}%` : "–"}
                  </td>
                  <td className="py-2 text-end text-fg-muted tabular-nums">
                    {row.durationSeconds
                      ? duration(row.durationSeconds)
                      : row.wordCount
                        ? `${String(row.wordCount)} words`
                        : "–"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {all && history.data.pagination.totalPages > 1 && (
            <div className="mt-2 flex items-center justify-end gap-2 text-xs">
              <button
                type="button"
                disabled={page <= 1}
                className="rounded-md border border-border px-2 py-1 disabled:opacity-40"
                onClick={() => {
                  setPage(page - 1);
                }}
              >
                Previous
              </button>
              <span className="text-fg-muted tabular-nums">
                {page} / {history.data.pagination.totalPages}
              </span>
              <button
                type="button"
                disabled={page >= history.data.pagination.totalPages}
                className="rounded-md border border-border px-2 py-1 disabled:opacity-40"
                onClick={() => {
                  setPage(page + 1);
                }}
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
