"use client";

import { useEffect, useId, useRef, useState } from "react";

import { niceScale } from "@/components/charts/scale";
import { smoothPath } from "@/components/charts/smooth-path";

/** A small trend line with a soft area under it, filling its box. */
export function Sparkline({
  values,
  className,
}: {
  values: readonly number[];
  className?: string;
}) {
  const id = useId().replaceAll(":", "");
  if (values.length < 2) {
    return <div className={className} aria-hidden="true" />;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const points = values.map((value, index) => ({
    x: (index / (values.length - 1)) * 100,
    y: 30 - ((value - min) / span) * 26,
  }));
  const line = smoothPath(points);
  return (
    <svg viewBox="0 0 100 32" preserveAspectRatio="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--an)" stopOpacity="0.28" />
          <stop offset="1" stopColor="var(--an)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L 100 32 L 0 32 Z`} fill={`url(#${id})`} />
      <path
        d={line}
        fill="none"
        stroke="var(--an)"
        strokeWidth="1.6"
        vectorEffect="non-scaling-stroke"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export interface LineSeries {
  label: string;
  /** CSS colour. */
  color: string;
  values: readonly number[];
  /** Fill the area under this series. */
  area?: boolean;
}

const HEIGHT = 150;
const MARGIN = { top: 10, right: 12, bottom: 24, left: 36 };

/**
 * A line chart with dots over labelled points (days or weeks), on one shared axis. Hover or
 * tap shows the values at the nearest point.
 */
export function LineChart({
  labels,
  series,
  format,
  floor,
  ceiling,
  title,
}: {
  labels: readonly string[];
  series: readonly LineSeries[];
  format: (value: number) => string;
  floor?: number;
  ceiling?: number;
  title: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(520);
  const [active, setActive] = useState<number | null>(null);
  const gradient = useId().replaceAll(":", "");

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.max(240, entry.contentRect.width));
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, []);

  const all = series.flatMap((entry) => entry.values);
  const nice = niceScale(
    all.length > 0 ? [...all, ...(floor === undefined ? [] : [floor])] : [0, 1],
    4,
  );
  const top = ceiling === undefined ? nice.high : Math.min(ceiling, nice.high);
  const ticks: number[] = [];
  for (let tick = nice.low; tick <= top + 1e-9; tick += nice.step) ticks.push(tick);
  const scale = { min: nice.low, max: Math.max(top, nice.low + nice.step), ticks };
  const plotWidth = width - MARGIN.left - MARGIN.right;
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const count = labels.length;
  const x = (index: number) =>
    MARGIN.left + (count <= 1 ? plotWidth / 2 : (index / (count - 1)) * plotWidth);
  const y = (value: number) =>
    MARGIN.top + plotHeight - ((value - scale.min) / (scale.max - scale.min || 1)) * plotHeight;
  const every = Math.max(1, Math.ceil(count / Math.max(2, Math.floor(plotWidth / 70))));

  const pick = (clientX: number) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect || count === 0) return;
    const ratio = (clientX - rect.left - MARGIN.left) / plotWidth;
    setActive(Math.max(0, Math.min(count - 1, Math.round(ratio * (count - 1)))));
  };

  return (
    <div
      ref={box}
      className="relative"
      onPointerMove={(event) => {
        pick(event.clientX);
      }}
      onPointerLeave={() => {
        setActive(null);
      }}
    >
      <svg
        width={width}
        height={HEIGHT}
        role="img"
        aria-label={`${title}: ${series
          .map(
            (entry) =>
              `${entry.label} from ${format(entry.values[0] ?? 0)} to ${format(entry.values.at(-1) ?? 0)}`,
          )
          .join("; ")}`}
        className="block max-w-full"
      >
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--an)" stopOpacity="0.2" />
            <stop offset="1" stopColor="var(--an)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {scale.ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={MARGIN.left}
              x2={width - MARGIN.right}
              y1={y(tick)}
              y2={y(tick)}
              stroke="var(--tl-border)"
              strokeDasharray={tick === scale.min ? undefined : "3 4"}
            />
            <text
              x={MARGIN.left - 8}
              y={y(tick)}
              dy="0.32em"
              textAnchor="end"
              className="fill-fg-muted text-[10px]"
            >
              {format(tick)}
            </text>
          </g>
        ))}
        {labels.map((label, index) =>
          index % every === 0 || index === count - 1 ? (
            <text
              key={`${label}-${String(index)}`}
              x={x(index)}
              y={HEIGHT - 6}
              textAnchor="middle"
              className="fill-fg-muted text-[10px]"
            >
              {label}
            </text>
          ) : null,
        )}
        {active !== null && (
          <line
            x1={x(active)}
            x2={x(active)}
            y1={MARGIN.top}
            y2={MARGIN.top + plotHeight}
            stroke="var(--tl-border)"
          />
        )}
        {series.map((entry) => {
          const points = entry.values.map((value, index) => ({ x: x(index), y: y(value) }));
          if (points.length === 0) return null;
          const line = points.length > 1 ? smoothPath(points) : "";
          const base = MARGIN.top + plotHeight;
          return (
            <g key={entry.label}>
              {entry.area && points.length > 1 && (
                <path
                  d={`${line} L ${String(points.at(-1)?.x ?? 0)} ${String(base)} L ${String(points[0]?.x ?? 0)} ${String(base)} Z`}
                  fill={`url(#${gradient})`}
                />
              )}
              {line && <path d={line} fill="none" stroke={entry.color} strokeWidth="2" />}
              {points.map((point, index) => (
                <circle
                  key={index}
                  cx={point.x}
                  cy={point.y}
                  r={active === index ? 4.5 : 3}
                  fill={entry.color}
                  stroke="var(--tl-surface)"
                  strokeWidth="1.5"
                />
              ))}
            </g>
          );
        })}
      </svg>
      {active !== null && (
        <div
          className="pointer-events-none absolute top-1 z-10 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs shadow-lg"
          style={{
            left: Math.min(width - 130, Math.max(0, x(active) + 10)),
          }}
        >
          <p className="font-semibold">{labels[active]}</p>
          {series.map((entry) => (
            <p key={entry.label} className="flex items-center gap-1.5 tabular-nums">
              <span className="size-2 rounded-full" style={{ background: entry.color }} />
              {entry.label}: {format(entry.values[active] ?? 0)}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

/** A ring showing one share (0–1) with a label in the middle. */
export function Donut({
  share,
  value,
  caption,
}: {
  share: number;
  value: string;
  caption: string;
}) {
  const radius = 42;
  const length = 2 * Math.PI * radius;
  return (
    <div className="relative grid size-32 shrink-0 place-items-center">
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke="var(--an-2)"
          strokeOpacity="0.45"
          strokeWidth="11"
        />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke="var(--an)"
          strokeWidth="11"
          strokeLinecap="round"
          strokeDasharray={`${String(length * Math.max(0, Math.min(1, share)))} ${String(length)}`}
        />
      </svg>
      <div className="text-center">
        <p className="text-xl font-bold tabular-nums">{value}</p>
        <p className="text-[11px] text-fg-muted">{caption}</p>
      </div>
    </div>
  );
}
