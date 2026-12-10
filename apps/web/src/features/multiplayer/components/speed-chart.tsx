"use client";

import { useEffect, useId, useRef, useState } from "react";

import { smoothArea, smoothPath } from "@/components/charts/smooth-path";

export interface SpeedSeries {
  label: string;
  /** Smoothed wpm per second. */
  values: number[];
  /** A theme colour (CSS value); text never wears it. */
  color: string;
}

const H = 230;
const PAD = { top: 22, right: 16, bottom: 26, left: 38 };
/** Below this width the chart keeps its layout and scales down instead. */
const MIN_W = 360;

/** Tracks an element's width (for a chart drawn at its real size, so text stays crisp). */
function useWidth<T extends HTMLElement>(fallback: number) {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.round(entry.contentRect.width));
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, []);
  return [ref, width] as const;
}

/** A rounded label on the chart (the average, the peak). */
function Pill({
  x,
  y,
  text,
  fill,
  ink,
  anchor = "middle",
}: {
  x: number;
  y: number;
  text: string;
  fill: string;
  ink: string;
  anchor?: "start" | "middle";
}) {
  const width = text.length * 6.2 + 12;
  const left = anchor === "middle" ? x - width / 2 : x;
  return (
    <g>
      <rect x={left} y={y - 9} width={width} height={18} rx={9} fill={fill} />
      <text
        x={left + width / 2}
        y={y + 3.5}
        textAnchor="middle"
        fill={ink}
        className="text-[10.5px] font-semibold tabular-nums"
      >
        {text}
      </text>
    </g>
  );
}

/**
 * Speed during the race: the player's smoothed speed (with its raw per-second speed faintly
 * behind), against one rival, with the player's average and peak marked. Drawn at the real
 * width of its container; hover or arrow keys read out any second; a table view is below.
 */
export function SpeedChart({
  mine,
  raw,
  rival,
  average,
}: {
  mine: SpeedSeries;
  /** The player's unsmoothed speed per second, drawn faintly. */
  raw: number[] | null;
  rival: SpeedSeries | null;
  average: number;
}) {
  const id = useId();
  const [box, measured] = useWidth<HTMLDivElement>(640);
  const W = Math.max(MIN_W, measured);
  const [hover, setHover] = useState<number | null>(null);
  const length = Math.max(mine.values.length, rival?.values.length ?? 0, 2);
  const top = Math.max(40, ...mine.values, ...(rival?.values ?? []), average);
  const step = top > 150 ? 40 : 20;
  const yMax = Math.ceil((top * 1.12) / step) * step;
  const x = (second: number) => PAD.left + (second / (length - 1)) * (W - PAD.left - PAD.right);
  const y = (wpm: number) => PAD.top + (1 - wpm / yMax) * (H - PAD.top - PAD.bottom);
  const points = (values: number[]) =>
    values.map((value, second) => ({ x: x(second), y: y(value) }));
  const minePoints = points(mine.values);
  const rivalPoints = rival ? points(rival.values) : [];
  const peak = mine.values.reduce(
    (best, value, second) => (value > best.value ? { value, second } : best),
    { value: 0, second: 0 },
  );
  const yTicks = Array.from({ length: yMax / step + 1 }, (_, index) => index * step);
  const every = length > 150 ? 30 : 15;
  const xTicks = Array.from(
    { length: Math.floor((length - 1) / every) },
    (_, index) => (index + 1) * every,
  );
  const last = (values: number[]) =>
    values.length > 0 ? { x: x(values.length - 1), y: y(values.at(-1) ?? 0) } : null;
  const mineEnd = last(mine.values);
  const rivalEnd = rival ? last(rival.values) : null;
  const shown = [mine, ...(rival ? [rival] : [])];

  const pick = (clientX: number, rect: DOMRect) => {
    const local = ((clientX - rect.left) / rect.width) * W;
    const second = Math.round(((local - PAD.left) / (W - PAD.left - PAD.right)) * (length - 1));
    setHover(Math.min(length - 1, Math.max(0, second)));
  };

  // The peak's pill sits above the point, kept inside the plot.
  const peakX = Math.min(W - PAD.right - 34, Math.max(PAD.left + 34, x(peak.second)));

  return (
    <figure className="flex flex-col gap-2" aria-labelledby={`${id}-title`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <figcaption id={`${id}-title`} className="text-sm font-semibold">
          Speed during the race
        </figcaption>
        <div className="flex flex-wrap items-center gap-4 text-xs text-fg-muted">
          {shown.map((series) => (
            <span key={series.label} className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded-full" style={{ background: series.color }} />
              {series.label}
            </span>
          ))}
          <span className="flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dashed border-warning" />
            Your Ø
          </span>
        </div>
      </div>
      <div ref={box} className="relative w-full">
        <svg
          viewBox={`0 0 ${String(W)} ${String(H)}`}
          width="100%"
          className="block touch-none overflow-visible"
          role="img"
          aria-label={`Your speed peaked at ${String(peak.value)} wpm; your average was ${String(average)} wpm.`}
          tabIndex={0}
          onPointerMove={(event) => {
            pick(event.clientX, event.currentTarget.getBoundingClientRect());
          }}
          onPointerLeave={() => {
            setHover(null);
          }}
          onKeyDown={(event) => {
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            event.preventDefault();
            const move = event.key === "ArrowRight" ? 1 : -1;
            setHover((current) =>
              Math.min(length - 1, Math.max(0, (current ?? peak.second) + move)),
            );
          }}
          onBlur={() => {
            setHover(null);
          }}
        >
          <defs>
            <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={mine.color} stopOpacity="0.28" />
              <stop offset="100%" stopColor={mine.color} stopOpacity="0" />
            </linearGradient>
          </defs>
          {yTicks.map((tick) => (
            <g key={tick}>
              <line
                x1={PAD.left}
                x2={W - PAD.right}
                y1={y(tick)}
                y2={y(tick)}
                stroke="var(--tl-border)"
                strokeDasharray={tick === 0 ? undefined : "2 4"}
              />
              <text
                x={PAD.left - 8}
                y={y(tick) + 3.5}
                textAnchor="end"
                className="fill-fg-muted text-[10.5px] tabular-nums"
              >
                {tick}
              </text>
            </g>
          ))}
          {xTicks.map((tick) => (
            <text
              key={tick}
              x={x(tick)}
              y={H - 7}
              textAnchor="middle"
              className="fill-fg-muted text-[10.5px] tabular-nums"
            >
              {tick} s
            </text>
          ))}
          <path
            d={smoothArea(minePoints, y(0))}
            fill={`url(#${id}-fill)`}
            className="animate-[tl-fade-up_0.9s_ease-out_both]"
          />
          {raw && (
            <path
              d={smoothPath(points(raw))}
              fill="none"
              stroke={mine.color}
              strokeOpacity="0.3"
              strokeWidth="1.25"
              strokeLinejoin="round"
              className="animate-[tl-fade-up_0.9s_ease-out_0.3s_both]"
            />
          )}
          {rival && (
            <path
              d={smoothPath(rivalPoints)}
              pathLength={1}
              fill="none"
              stroke={rival.color}
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
              className="tl-draw"
            />
          )}
          <path
            d={smoothPath(minePoints)}
            pathLength={1}
            fill="none"
            stroke={mine.color}
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
            className="tl-draw"
          />
          <line
            x1={PAD.left}
            x2={W - PAD.right}
            y1={y(average)}
            y2={y(average)}
            stroke="var(--tl-warning)"
            strokeOpacity="0.85"
            strokeWidth="1.25"
            strokeDasharray="5 4"
          />
          {[
            rivalEnd && { point: rivalEnd, color: rival?.color ?? "" },
            mineEnd && { point: mineEnd, color: mine.color },
          ].map(
            (end, index) =>
              end && (
                <circle
                  key={index}
                  cx={end.point.x}
                  cy={end.point.y}
                  r="3.5"
                  fill={end.color}
                  stroke="var(--tl-surface)"
                  strokeWidth="1.5"
                  className="animate-[tl-fade-up_0.4s_ease-out_1s_both]"
                />
              ),
          )}
          <Pill
            x={PAD.left + 4}
            y={y(average)}
            text={`Ø ${String(average)}`}
            fill="var(--tl-warning)"
            ink="var(--tl-bg)"
            anchor="start"
          />
          {peak.value > 0 && (
            <g className="animate-[tl-fade-up_0.4s_ease-out_0.8s_both]">
              <line
                x1={x(peak.second)}
                x2={peakX}
                y1={y(peak.value) - 4}
                y2={y(peak.value) - 9}
                stroke={mine.color}
              />
              <circle
                cx={x(peak.second)}
                cy={y(peak.value)}
                r="4.5"
                fill="var(--tl-surface)"
                stroke={mine.color}
                strokeWidth="2.5"
              />
              <Pill
                x={peakX}
                y={Math.max(10, y(peak.value) - 17)}
                text={`Peak ${String(peak.value)}`}
                fill={mine.color}
                ink="var(--tl-accent-fg)"
              />
            </g>
          )}
          {hover !== null && (
            <g>
              <line
                x1={x(hover)}
                x2={x(hover)}
                y1={PAD.top}
                y2={H - PAD.bottom}
                stroke="var(--tl-fg-subtle)"
                strokeDasharray="3 3"
              />
              {[rival, mine].map((series) =>
                series?.values[hover] !== undefined ? (
                  <circle
                    key={series.label}
                    cx={x(hover)}
                    cy={y(series.values[hover] ?? 0)}
                    r="4"
                    fill={series.color}
                    stroke="var(--tl-surface)"
                    strokeWidth="2"
                  />
                ) : null,
              )}
            </g>
          )}
        </svg>
        {hover !== null && (
          <div
            className="pointer-events-none absolute top-1 min-w-36 rounded-lg border border-border bg-surface/95 px-3 py-2 text-xs tabular-nums shadow-lg backdrop-blur-sm"
            style={{
              left: `${String((x(hover) / W) * 100)}%`,
              transform: x(hover) > W / 2 ? "translateX(calc(-100% - 10px))" : "translateX(10px)",
            }}
          >
            <p className="mb-1 text-fg-muted">{hover} s</p>
            {shown.map((series) => (
              <p key={series.label} className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-1.5 text-fg-muted">
                  <span className="size-2 rounded-full" style={{ background: series.color }} />
                  {series.label}
                </span>
                <span className="font-semibold">{series.values[hover] ?? "–"} wpm</span>
              </p>
            ))}
          </div>
        )}
      </div>
      <details className="text-xs text-fg-muted">
        <summary className="cursor-pointer select-none">Show as table</summary>
        <div className="mt-2 max-h-48 overflow-y-auto">
          <table className="w-full tabular-nums">
            <thead>
              <tr>
                <th className="text-start font-medium">Second</th>
                <th className="text-end font-medium">{mine.label}</th>
                {rival && <th className="text-end font-medium">{rival.label}</th>}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length }, (_, second) => (
                <tr key={second}>
                  <td>{second}</td>
                  <td className="text-end">{mine.values[second] ?? "–"}</td>
                  {rival && <td className="text-end">{rival.values[second] ?? "–"}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
