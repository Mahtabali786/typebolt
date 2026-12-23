"use client";

import { useEffect, useId, useRef, useState } from "react";

import { smoothArea, smoothPath } from "@/components/charts/smooth-path";
import { cx } from "@/lib/cx";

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
/** How near (in chart units) the pointer must be to another racer's line to pick it out. */
const NEAR_PX = 16;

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
 * behind), against every other racer in light lines, with the player's average and peak
 * marked. Drawn at the real width of its container; hover or arrow keys read out any
 * second; a table view is below.
 */
export function SpeedChart({
  mine,
  raw,
  others,
  average,
}: {
  mine: SpeedSeries;
  /** The player's raw speed per second (lightly smoothed), drawn faintly. */
  raw: number[] | null;
  /** Everyone else who raced, best placed first. */
  others: readonly SpeedSeries[];
  average: number;
}) {
  const id = useId();
  const [box, measured] = useWidth<HTMLDivElement>(640);
  const W = Math.max(MIN_W, measured);
  const [hover, setHover] = useState<number | null>(null);
  // The racer whose line is picked out (pointer near it, or their name hovered); the others
  // stay faint so your own line reads clearly.
  const [focus, setFocus] = useState<string | null>(null);
  const length = Math.max(mine.values.length, ...others.map((series) => series.values.length), 2);
  // Every line counts towards the top, the raw one too: nothing is drawn off the chart.
  const top = Math.max(
    40,
    ...mine.values,
    ...(raw ?? []),
    ...others.flatMap((series) => series.values),
    average,
  );
  const step = top > 150 ? 40 : 20;
  const yMax = Math.ceil((top * 1.12) / step) * step;
  const x = (second: number) => PAD.left + (second / (length - 1)) * (W - PAD.left - PAD.right);
  const y = (wpm: number) => PAD.top + (1 - wpm / yMax) * (H - PAD.top - PAD.bottom);
  const points = (values: number[]) =>
    values.map((value, second) => ({ x: x(second), y: y(value) }));
  const minePoints = points(mine.values);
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
  const shown = [mine, ...others];

  const pick = (clientX: number, clientY: number, rect: DOMRect) => {
    const local = ((clientX - rect.left) / rect.width) * W;
    const second = Math.min(
      length - 1,
      Math.max(0, Math.round(((local - PAD.left) / (W - PAD.left - PAD.right)) * (length - 1))),
    );
    setHover(second);
    // The other racer whose line is nearest the pointer at that second, if it's close.
    const localY = ((clientY - rect.top) / rect.height) * H;
    let nearest: { label: string; distance: number } | null = null;
    for (const series of others) {
      const value = series.values[second];
      if (value === undefined) continue;
      const distance = Math.abs(y(value) - localY);
      if (distance < (nearest?.distance ?? NEAR_PX)) nearest = { label: series.label, distance };
    }
    setFocus(nearest?.label ?? null);
  };
  const picked = others.find((series) => series.label === focus) ?? null;

  // The peak's pill sits above the point, kept inside the plot.
  const peakX = Math.min(W - PAD.right - 34, Math.max(PAD.left + 34, x(peak.second)));

  return (
    <figure className="flex flex-col gap-2" aria-labelledby={`${id}-title`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <figcaption id={`${id}-title`} className="text-sm font-semibold">
          Speed during the race
        </figcaption>
        <div className="flex flex-wrap items-center gap-4 text-xs text-fg-muted">
          {shown.map((series) => {
            const theirs = series !== mine;
            const lit = !theirs || focus === series.label;
            return (
              <span
                key={series.label}
                // Hovering a name picks out that racer's line.
                onPointerEnter={
                  theirs
                    ? () => {
                        setFocus(series.label);
                      }
                    : undefined
                }
                onPointerLeave={
                  theirs
                    ? () => {
                        setFocus(null);
                      }
                    : undefined
                }
                className={cx(
                  "flex items-center gap-1.5 transition-opacity",
                  theirs && "cursor-default",
                  focus !== null && !lit && "opacity-50",
                  focus === series.label && "font-semibold text-fg",
                )}
              >
                <span
                  className={cx("w-4 rounded-full", lit ? "h-1" : "h-0.5")}
                  style={{ background: series.color, opacity: lit ? 1 : 0.45 }}
                />
                {series.label}
              </span>
            );
          })}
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
            pick(event.clientX, event.clientY, event.currentTarget.getBoundingClientRect());
          }}
          onPointerLeave={() => {
            setHover(null);
            setFocus(null);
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
          {/* The other racers: very faint behind your line, until one is picked out. */}
          {others.map((series) => (
            <path
              key={series.label}
              d={smoothPath(points(series.values))}
              pathLength={1}
              fill="none"
              stroke={series.color}
              strokeOpacity={focus === series.label ? 0 : focus ? 0.1 : 0.22}
              strokeWidth="1.25"
              strokeLinejoin="round"
              strokeLinecap="round"
              className="tl-draw transition-[stroke-opacity] duration-200"
            />
          ))}
          <path
            d={smoothPath(minePoints)}
            pathLength={1}
            fill="none"
            stroke={mine.color}
            strokeOpacity={picked ? 0.45 : 1}
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
            className="tl-draw transition-[stroke-opacity] duration-200"
          />
          {/* The picked-out racer, on top: bold and in full colour. */}
          {picked && (
            <path
              d={smoothPath(points(picked.values))}
              fill="none"
              stroke={picked.color}
              strokeWidth="2.75"
              strokeLinejoin="round"
              strokeLinecap="round"
              style={{ filter: `drop-shadow(0 0 4px ${picked.color})` }}
            />
          )}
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
            ...others.map((series) => {
              const end = last(series.values);
              return end && { point: end, color: series.color, faint: focus !== series.label };
            }),
            mineEnd && { point: mineEnd, color: mine.color, faint: false },
          ].map(
            (end, index) =>
              end && (
                <circle
                  key={index}
                  cx={end.point.x}
                  cy={end.point.y}
                  r={end.faint ? 2.5 : 3.5}
                  fill={end.color}
                  fillOpacity={end.faint ? 0.3 : 1}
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
              {/* Dots for your line and the picked-out one; the rest stay in the readout. */}
              {[picked, mine].map((series) =>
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
              <p
                key={series.label}
                className={cx(
                  "flex items-center justify-between gap-3",
                  focus !== null && series !== mine && focus !== series.label && "opacity-50",
                  focus === series.label && "font-semibold",
                )}
              >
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
                {others.map((series) => (
                  <th key={series.label} className="text-end font-medium">
                    {series.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length }, (_, second) => (
                <tr key={second}>
                  <td>{second}</td>
                  <td className="text-end">{mine.values[second] ?? "–"}</td>
                  {others.map((series) => (
                    <td key={series.label} className="text-end">
                      {series.values[second] ?? "–"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
