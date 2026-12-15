"use client";

import type { KeyAnalytics, PracticeProgress, TimelinePoint } from "@typinglab/shared";
import { useId, useMemo, useState, type ReactNode } from "react";

import { cx } from "@/lib/cx";

/** A chart's frame: title, one line on what it shows, an optional action, the chart. */
export function ChartCard({
  title,
  subtitle,
  action,
  children,
  className,
}: {
  title: string;
  subtitle: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className={cx(
        "flex min-w-0 flex-col gap-4 rounded-(--radius-card) border border-border bg-surface p-5",
        className,
      )}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={id} className="text-base font-semibold">
            {title}
          </h2>
          <p className="text-xs text-fg-muted">{subtitle}</p>
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

/** A figure with a label and, optionally, a change and a meter (the stats row). */
export function StatTile({
  label,
  value,
  delta,
  meter,
}: {
  label: string;
  value: string;
  /** Signed change and whether it's good news. */
  delta?: { text: string; good: boolean | null } | undefined;
  /** 0–1: a thin meter under the value. */
  meter?: number | undefined;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-(--radius-card) border border-border bg-surface p-4">
      <span className="text-xs text-fg-muted">{label}</span>
      <span className="flex items-baseline gap-2">
        <span className="text-2xl font-semibold tracking-tight">{value}</span>
        {delta && (
          <span
            className={cx(
              "text-xs font-medium tabular-nums",
              delta.good === null ? "text-fg-muted" : delta.good ? "text-success" : "text-warning",
            )}
          >
            {delta.text}
          </span>
        )}
      </span>
      {meter !== undefined && (
        <span
          className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-muted"
          aria-hidden="true"
        >
          <span
            className="block h-full rounded-full bg-accent"
            style={{ width: `${String(Math.round(Math.min(1, Math.max(0, meter)) * 100))}%` }}
          />
        </span>
      )}
    </div>
  );
}

/** Letters with enough presses to judge, the most missed first. */
export function weakestLetters(keys: readonly KeyAnalytics[], limit = 8): KeyAnalytics[] {
  const letters = new Map<string, KeyAnalytics>();
  for (const key of keys) {
    const letter = key.key.toLowerCase();
    if (!/^\p{L}$/u.test(letter)) continue;
    // Upper and lower case are the same key: merged.
    const seen = letters.get(letter);
    if (!seen) {
      letters.set(letter, { ...key, key: letter });
      continue;
    }
    const presses = seen.presses + key.presses;
    const errors = seen.errors + key.errors;
    letters.set(letter, {
      key: letter,
      presses,
      errors,
      accuracy: presses > 0 ? ((presses - errors) / presses) * 100 : 100,
      averageLatencyMs:
        presses > 0
          ? (seen.averageLatencyMs * seen.presses + key.averageLatencyMs * key.presses) / presses
          : 0,
    });
  }
  return [...letters.values()]
    .filter((key) => key.presses >= 10 && key.errors > 0)
    .sort((a, b) => a.accuracy - b.accuracy || b.presses - a.presses)
    .slice(0, limit);
}

/**
 * The letters missed most over the period, as a miss-rate bar each (from zero, so lengths
 * compare honestly). Each row starts a drill for its key.
 */
export function KeyMissChart({
  keys,
  onDrill,
  busy,
}: {
  keys: readonly KeyAnalytics[];
  onDrill: (keys: string[]) => void;
  busy: boolean;
}) {
  if (keys.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-fg-muted">
        No missed letters yet. Take a few tests and your weakest keys will show here.
      </p>
    );
  }
  const worst = Math.max(...keys.map((key) => 100 - key.accuracy));
  // A clean top for the scale: the next whole 5% above the worst key.
  const top = Math.max(5, Math.ceil(worst / 5) * 5);
  return (
    <div className="flex flex-col gap-1">
      <ul className="flex flex-col">
        {keys.map((key) => {
          const miss = 100 - key.accuracy;
          return (
            <li key={key.key}>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  onDrill([key.key]);
                }}
                aria-label={`Drill ${key.key.toUpperCase()}: ${miss.toFixed(1)}% missed over ${String(key.presses)} presses`}
                className="group grid w-full grid-cols-[2rem_1fr_3.5rem] items-center gap-3 rounded-lg px-1.5 py-1.5 text-start transition hover:bg-surface-muted disabled:opacity-60"
              >
                <kbd className="flex size-8 items-center justify-center rounded-md border border-border bg-surface font-mono text-sm font-semibold uppercase group-hover:border-accent group-hover:text-accent">
                  {key.key}
                </kbd>
                <span className="relative h-2.5">
                  <span
                    className="absolute inset-y-0 left-0 rounded-e-[4px] bg-error/80"
                    style={{ width: `${String(Math.max(2, (miss / top) * 100))}%` }}
                  />
                </span>
                <span className="text-end text-sm tabular-nums">
                  <span className="group-hover:hidden">{miss.toFixed(1)}%</span>
                  <span className="hidden font-medium text-accent group-hover:inline">Drill →</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="ps-[3.25rem] text-[11px] text-fg-subtle">
        Share of presses missed · scale 0–{top}%
      </p>
    </div>
  );
}

const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" });

/**
 * Average speed per day over the period: a 2px line over a faint wash, three recessive
 * gridlines, the latest value at the line's end. Hovering a day shows its figures.
 */
export function SpeedTrendChart({
  points,
  perWeek,
}: {
  points: readonly TimelinePoint[];
  /** The trend in wpm per week (least squares), when there's enough data. */
  perWeek?: number | null | undefined;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const width = 560;
  const height = 250;
  const pad = { top: 12, right: 44, bottom: 24, left: 32 };

  const geometry = useMemo(() => {
    const values = points.map((point) => point.averageWpm);
    const low = Math.min(...values);
    const high = Math.max(...values);
    // Clean ticks: steps of 5 or 10 wpm around the data.
    const step = high - low > 40 ? 20 : high - low > 15 ? 10 : 5;
    const min = Math.max(0, Math.floor((low - step / 2) / step) * step);
    const max = Math.ceil((high + step / 2) / step) * step;
    const x = (index: number) =>
      pad.left +
      (points.length === 1
        ? (width - pad.left - pad.right) / 2
        : (index / (points.length - 1)) * (width - pad.left - pad.right));
    const y = (wpm: number) =>
      pad.top + (1 - (wpm - min) / Math.max(1, max - min)) * (height - pad.top - pad.bottom);
    const ticks = [min, (min + max) / 2, max];
    return { x, y, ticks };
  }, [points, pad.left, pad.right, pad.top, pad.bottom]);

  if (points.length < 2) {
    return (
      <p className="py-8 text-center text-sm text-fg-muted">
        Your speed trend appears after tests on two different days.
      </p>
    );
  }

  const { x, y, ticks } = geometry;
  const line = points
    .map(
      (point, index) =>
        `${index === 0 ? "M" : "L"}${String(x(index))},${String(y(point.averageWpm))}`,
    )
    .join(" ");
  const baseline = height - pad.bottom;
  const area = `${line} L${String(x(points.length - 1))},${String(baseline)} L${String(x(0))},${String(baseline)} Z`;
  const last = points[points.length - 1];
  const shown = hover === null ? null : points[hover];

  const average =
    points.reduce((sum, point) => sum + point.averageWpm * point.tests, 0) /
    Math.max(
      1,
      points.reduce((sum, point) => sum + point.tests, 0),
    );
  return (
    <div className="flex flex-col gap-4">
      <dl className="flex flex-wrap gap-x-8 gap-y-2">
        <div>
          <dt className="text-xs text-fg-muted">Latest day</dt>
          <dd className="text-xl font-semibold tabular-nums">
            {Math.round(last?.averageWpm ?? 0)}{" "}
            <span className="text-sm font-normal text-fg-muted">wpm</span>
          </dd>
        </div>
        <div>
          <dt className="text-xs text-fg-muted">30-day average</dt>
          <dd className="text-xl font-semibold tabular-nums">
            {Math.round(average)} <span className="text-sm font-normal text-fg-muted">wpm</span>
          </dd>
        </div>
        {perWeek !== null && perWeek !== undefined && (
          <div>
            <dt className="text-xs text-fg-muted">Trend</dt>
            <dd
              className={cx(
                "text-xl font-semibold tabular-nums",
                Math.abs(perWeek) < 0.1 ? "" : perWeek > 0 ? "text-success" : "text-warning",
              )}
            >
              {perWeek > 0 ? "+" : ""}
              {perWeek.toFixed(1)}{" "}
              <span className="text-sm font-normal text-fg-muted">wpm / week</span>
            </dd>
          </div>
        )}
      </dl>
      <div className="relative">
        <svg
          data-chart="speed"
          viewBox={`0 0 ${String(width)} ${String(height)}`}
          className="h-auto w-full overflow-visible"
          role="img"
          aria-label={`Average speed per day, from ${String(Math.round(points[0]?.averageWpm ?? 0))} to ${String(Math.round(last?.averageWpm ?? 0))} wpm`}
          onMouseLeave={() => {
            setHover(null);
          }}
          onMouseMove={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            const at = ((event.clientX - box.left) / box.width) * width;
            const share = (at - pad.left) / (width - pad.left - pad.right);
            setHover(
              Math.min(points.length - 1, Math.max(0, Math.round(share * (points.length - 1)))),
            );
          }}
        >
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y(tick)}
                y2={y(tick)}
                className="stroke-border"
                strokeWidth={1}
              />
              <text
                x={pad.left - 8}
                y={y(tick)}
                dy="0.32em"
                textAnchor="end"
                className="fill-fg-subtle text-[11px] tabular-nums"
              >
                {Math.round(tick)}
              </text>
            </g>
          ))}
          <path d={area} className="fill-accent/10" />
          <path
            d={line}
            className="fill-none stroke-accent"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {last && (
            <>
              <circle
                cx={x(points.length - 1)}
                cy={y(last.averageWpm)}
                r={4}
                className="fill-accent stroke-surface"
                strokeWidth={2}
              />
              <text
                x={x(points.length - 1) + 10}
                y={y(last.averageWpm)}
                dy="0.32em"
                className="fill-fg text-[12px] font-semibold tabular-nums"
              >
                {Math.round(last.averageWpm)}
              </text>
            </>
          )}
          {shown && hover !== null && (
            <g>
              <line
                x1={x(hover)}
                x2={x(hover)}
                y1={pad.top}
                y2={baseline}
                className="stroke-fg-subtle"
                strokeWidth={1}
              />
              <circle
                cx={x(hover)}
                cy={y(shown.averageWpm)}
                r={4}
                className="fill-accent stroke-surface"
                strokeWidth={2}
              />
            </g>
          )}
          <text x={pad.left} y={height - 6} className="fill-fg-subtle text-[11px]">
            {shortDate(points[0]?.date ?? "")}
          </text>
          <text
            x={width - pad.right}
            y={height - 6}
            textAnchor="end"
            className="fill-fg-subtle text-[11px]"
          >
            {shortDate(last?.date ?? "")}
          </text>
        </svg>
        {shown && hover !== null && (
          <div
            className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs shadow-md"
            style={{ left: `${String((x(hover) / width) * 100)}%` }}
            role="status"
          >
            <p className="font-medium">{shortDate(shown.date)}</p>
            <p className="text-fg-muted tabular-nums">
              {Math.round(shown.averageWpm)} wpm · {shown.averageAccuracy.toFixed(1)}% ·{" "}
              {shown.tests} {shown.tests === 1 ? "test" : "tests"}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Accuracy of each drilled key in regular tests, before practice and since: two dots joined
 * by a line per key (grey before, accent since), on a shared scale ending at 100%.
 */
export function BeforeAfterChart({
  keys,
}: {
  keys: NonNullable<PracticeProgress["comparison"]>["keys"];
}) {
  const rows = keys.filter((key) => key.before !== null || key.after !== null).slice(0, 8);
  if (rows.length === 0) return null;
  const values = rows.flatMap((key) => [key.before, key.after]).filter((v) => v !== null);
  const min = Math.max(0, Math.floor((Math.min(...values) - 2) / 5) * 5);
  const at = (value: number) => ((value - min) / (100 - min)) * 100;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-4 text-xs text-fg-muted" aria-hidden="true">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-fg-subtle" /> Before practice
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-accent" /> Since
        </span>
      </div>
      <ul className="flex flex-col gap-2.5">
        {rows.map((key) => {
          const from = key.before ?? key.after ?? 0;
          const to = key.after ?? key.before ?? 0;
          const change = key.before !== null && key.after !== null ? key.after - key.before : null;
          return (
            <li
              key={key.key}
              className="grid grid-cols-[2rem_1fr_5.5rem] items-center gap-3 text-sm"
              aria-label={`${key.key.toUpperCase()}: ${key.before === null ? "no data" : `${key.before.toFixed(1)}%`} before, ${key.after === null ? "no data" : `${key.after.toFixed(1)}%`} since`}
            >
              <kbd className="flex size-8 items-center justify-center rounded-md border border-border font-mono font-semibold uppercase">
                {key.key}
              </kbd>
              <span className="relative h-3" aria-hidden="true">
                <span className="absolute inset-x-0 top-1/2 h-px bg-border" />
                <span
                  className={cx(
                    "absolute top-1/2 h-0.5 -translate-y-1/2",
                    to >= from ? "bg-accent/50" : "bg-warning/60",
                  )}
                  style={{
                    left: `${String(Math.min(at(from), at(to)))}%`,
                    width: `${String(Math.abs(at(to) - at(from)))}%`,
                  }}
                />
                {key.before !== null && (
                  <span
                    className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-fg-subtle ring-2 ring-surface"
                    style={{ left: `${String(at(key.before))}%` }}
                  />
                )}
                {key.after !== null && (
                  <span
                    className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent ring-2 ring-surface"
                    style={{ left: `${String(at(key.after))}%` }}
                  />
                )}
              </span>
              <span className="text-end tabular-nums">
                {key.after === null ? "–" : `${key.after.toFixed(1)}%`}
                {change !== null && (
                  <span
                    className={cx(
                      "ms-1.5 text-xs",
                      Math.abs(change) < 0.1
                        ? "text-fg-muted"
                        : change > 0
                          ? "text-success"
                          : "text-warning",
                    )}
                  >
                    {change > 0 ? "+" : ""}
                    {change.toFixed(1)}
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="ps-[3.25rem] text-[11px] text-fg-subtle">Accuracy · scale {min}–100%</p>
    </div>
  );
}
