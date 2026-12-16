"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";

import { niceScale, separateLabels } from "./scale";
import { smoothPath } from "./smooth-path";

export interface TrendSeries<K extends string> {
  key: K;
  label: string;
  /** Tailwind stroke/fill/background classes for the series colour. */
  stroke: string;
  fill: string;
  swatch: string;
}

export interface TrendPoint<K extends string> {
  /** YYYY-MM-DD */
  date: string;
  values: Record<K, number>;
}

const HEIGHT = 220;
const MARGIN = { top: 16, right: 56, bottom: 28, left: 44 };

const formatDay = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" });

/**
 * A line chart over dates: one or two series of the same unit on a single shared axis
 * (never dual-axis). Legend plus end labels, a crosshair tooltip that also works with the
 * arrow keys, and a table view.
 */
export function TrendChart<K extends string>({
  title,
  series,
  points,
  format,
  bucketLabel,
  ceiling,
}: {
  title: string;
  series: readonly TrendSeries<K>[];
  points: readonly TrendPoint<K>[];
  format: (value: number) => string;
  bucketLabel: (date: string) => string;
  /** Hard upper bound of the scale, e.g. 100 for percentages. */
  ceiling?: number;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(560);
  const [active, setActive] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.max(260, entry.contentRect.width));
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, []);

  const values = points.flatMap((point) => series.map((item) => point.values[item.key]));
  const nice = niceScale(values.length > 0 ? values : [0, 1]);
  const scale = ceiling !== undefined && nice.high > ceiling ? { ...nice, high: ceiling } : nice;
  const ticks: number[] = [];
  for (let tick = scale.low; tick <= scale.high + 1e-9; tick += scale.step) ticks.push(tick);

  const plotWidth = width - MARGIN.left - MARGIN.right;
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const x = (index: number) =>
    MARGIN.left + (points.length <= 1 ? plotWidth / 2 : (index / (points.length - 1)) * plotWidth);
  const y = (value: number) =>
    MARGIN.top + plotHeight - ((value - scale.low) / (scale.high - scale.low)) * plotHeight;
  const last = points.at(-1);
  const current = active === null ? null : points[active];

  const endLabels =
    last && series.length === 2 && series[0] && series[1]
      ? separateLabels(y(last.values[series[0].key]), y(last.values[series[1].key]))
      : last
        ? series.map((item) => y(last.values[item.key]))
        : [];

  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const delta = event.key === "ArrowRight" ? 1 : -1;
    setActive((index) =>
      Math.min(points.length - 1, Math.max(0, (index ?? (delta > 0 ? -1 : points.length)) + delta)),
    );
  };

  return (
    <figure className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <figcaption className="text-sm font-semibold">{title}</figcaption>
        <div className="flex items-center gap-4 text-xs text-fg-muted">
          {series.length > 1 &&
            series.map((item) => (
              <span key={item.key} className="inline-flex items-center gap-1.5">
                <span className={`h-0.5 w-4 rounded-full ${item.swatch}`} /> {item.label}
              </span>
            ))}
          <button
            type="button"
            className="font-medium underline underline-offset-4 hover:text-fg"
            onClick={() => {
              setAsTable((value) => !value);
            }}
          >
            {asTable ? "Chart" : "Table"}
          </button>
        </div>
      </div>

      <div ref={container} className="relative">
        {points.length === 0 ? (
          <p className="flex h-40 items-center justify-center text-sm text-fg-muted">
            No tests in this period.
          </p>
        ) : asTable ? (
          <div className="max-h-64 overflow-auto rounded-lg border border-border">
            <table className="w-full text-left text-sm tabular-nums">
              <thead className="sticky top-0 bg-surface text-fg-muted">
                <tr>
                  <th scope="col" className="px-3 py-2 font-normal">
                    Period
                  </th>
                  {series.map((item) => (
                    <th key={item.key} scope="col" className="px-3 py-2 font-normal">
                      {item.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {points.map((point) => (
                  <tr key={point.date} className="border-t border-border">
                    <td className="px-3 py-1.5">{bucketLabel(point.date)}</td>
                    {series.map((item) => (
                      <td key={item.key} className="px-3 py-1.5">
                        {format(point.values[item.key])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <>
            <svg
              width={width}
              height={HEIGHT}
              role="img"
              tabIndex={0}
              aria-label={`${title}: ${String(points.length)} periods. Use the arrow keys to read each one.`}
              className="block overflow-visible outline-none focus-visible:rounded-md focus-visible:outline-2 focus-visible:outline-accent"
              onMouseMove={(event) => {
                const rect = event.currentTarget.getBoundingClientRect();
                const ratio = (event.clientX - rect.left - MARGIN.left) / plotWidth;
                setActive(
                  Math.min(points.length - 1, Math.max(0, Math.round(ratio * (points.length - 1)))),
                );
              }}
              onMouseLeave={() => {
                setActive(null);
              }}
              onBlur={() => {
                setActive(null);
              }}
              onKeyDown={onKeyDown}
            >
              {ticks.map((tick) => (
                <g key={tick}>
                  <line
                    x1={MARGIN.left}
                    x2={width - MARGIN.right}
                    y1={y(tick)}
                    y2={y(tick)}
                    className="stroke-border"
                  />
                  <text
                    x={MARGIN.left - 8}
                    y={y(tick)}
                    dy="0.32em"
                    textAnchor="end"
                    className="fill-fg-subtle text-[11px] tabular-nums"
                  >
                    {format(tick)}
                  </text>
                </g>
              ))}
              {[0, Math.floor((points.length - 1) / 2), points.length - 1]
                .filter((index, position, list) => list.indexOf(index) === position)
                .map((index) => (
                  <text
                    key={index}
                    x={x(index)}
                    y={HEIGHT - 8}
                    textAnchor="middle"
                    className="fill-fg-subtle text-[11px]"
                  >
                    {formatDay(points[index]?.date ?? "")}
                  </text>
                ))}
              {series.map((item) => (
                <g key={item.key}>
                  <path
                    d={smoothPath(
                      points.map((point, index) => ({
                        x: x(index),
                        y: y(point.values[item.key]),
                      })),
                    )}
                    fill="none"
                    strokeWidth={2}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    className={`tl-line ${item.stroke}`}
                  />
                  {points.length === 1 && last && (
                    <circle cx={x(0)} cy={y(last.values[item.key])} r={4} className={item.fill} />
                  )}
                </g>
              ))}
              {series.map((item, index) => (
                <text
                  key={item.key}
                  x={width - MARGIN.right + 6}
                  y={endLabels[index] ?? 0}
                  dy="0.32em"
                  className="fill-fg-muted text-[11px]"
                >
                  {series.length > 1 ? item.label : format(last?.values[item.key] ?? 0)}
                </text>
              ))}
              {current && (
                <g>
                  <line
                    x1={x(active ?? 0)}
                    x2={x(active ?? 0)}
                    y1={MARGIN.top}
                    y2={MARGIN.top + plotHeight}
                    strokeDasharray="3 3"
                    className="stroke-fg-subtle"
                  />
                  {series.map((item) => (
                    <circle
                      key={item.key}
                      cx={x(active ?? 0)}
                      cy={y(current.values[item.key])}
                      r={4}
                      strokeWidth={2}
                      className={`${item.fill} stroke-surface`}
                    />
                  ))}
                </g>
              )}
            </svg>
            {current && (
              <div
                role="status"
                // A transform, not `left`: following the pointer never shifts layout.
                className="pointer-events-none absolute top-1 left-0 w-40 rounded-lg border border-border bg-surface px-3 py-2 text-xs shadow-lg will-change-transform"
                style={{
                  transform: `translate3d(${String(Math.min(width - 168, Math.max(0, x(active ?? 0) + 12)))}px, 0, 0)`,
                }}
              >
                <p className="mb-1 text-fg-muted">{bucketLabel(current.date)}</p>
                {series.map((item) => (
                  <p key={item.key} className="flex justify-between gap-3">
                    <span className="text-fg-muted">{item.label}</span>
                    <span className="font-semibold tabular-nums">
                      {format(current.values[item.key])}
                    </span>
                  </p>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </figure>
  );
}
