"use client";

import type { SpeedSample } from "@typinglab/shared";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

import { niceScale, separateLabels } from "@/components/charts/scale";
import { smoothPath } from "@/components/charts/smooth-path";
import { smoothedAt, smoothSeries } from "@/components/charts/smooth-series";
import { shortTime } from "@/lib/clock";

/** Smoothing per line, in seconds (see `smoothedAt`). */
const SIGMA = { wpm: 0.8, raw: 1.6 } as const;

const HEIGHT = 270;
/** Errors sit on the axis as small crosses; the bottom margin holds the time labels. */
const MARGIN = { top: 30, right: 44, bottom: 40, left: 40 };
/** Time ticks: the first step that gives at most six labels. */
const TIME_STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600];

/**
 * Speed through the test: cumulative net WPM (a smooth line over a soft fill) and per-second
 * raw WPM on one axis from zero, with dashed gridlines, ticked time axis, the peak, the
 * test's average as a dashed line, and error markers. Includes a crosshair tooltip (mouse and
 * arrow keys) and a table view.
 */
export function SpeedChart({
  history,
  title = "Performance timeline",
}: {
  history: SpeedSample[];
  /** The heading over the chart, beside the Graph / Table switch. */
  title?: string;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [active, setActive] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);
  const gradient = `speed-fill-${useId().replace(/:/g, "")}`;

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.max(280, entry.contentRect.width));
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, []);

  if (history.length < 2) {
    return (
      <p className="text-sm text-fg-muted">The test was too short to chart speed over time.</p>
    );
  }

  // From zero: the height of the line is the speed.
  const scale = niceScale([0, ...history.flatMap((sample) => [sample.wpm, sample.raw])], 6);
  const domain: [number, number] = [scale.low, scale.high];
  const tickValues: number[] = [];
  for (let tick = scale.low; tick <= scale.high + 1e-9; tick += scale.step) tickValues.push(tick);
  const plotWidth = width - MARGIN.left - MARGIN.right;
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  // The lines run the plot's full width: the first sample sits on the vertical axis.
  const firstSecond = history[0]?.second ?? 0;
  const lastSecond = history.at(-1)?.second ?? 1;
  const span = Math.max(1e-6, lastSecond - firstSecond);
  const x = (second: number) => MARGIN.left + ((second - firstSecond) / span) * plotWidth;
  const y = (value: number) =>
    MARGIN.top +
    plotHeight -
    ((Math.min(value, domain[1]) - domain[0]) / (domain[1] - domain[0])) * plotHeight;
  // Drawn smoothed: raw speed jumps from second to second, so it is averaged over a few
  // seconds; the cumulative wpm is already steady and only lightly eased. The table,
  // tooltip and labels keep the exact numbers.
  const series = (key: "wpm" | "raw") =>
    history.map((sample) => ({ x: sample.second, y: sample[key] }));
  const smoothed = {
    wpm: series("wpm"),
    raw: series("raw"),
  };
  const at = (key: "wpm" | "raw", second: number) => smoothedAt(smoothed[key], SIGMA[key], second);
  const path = (key: "wpm" | "raw") =>
    smoothPath(
      smoothSeries(smoothed[key], SIGMA[key]).map((point) => ({
        x: x(point.x),
        y: y(point.y),
      })),
    );

  const last = history.at(-1);
  const labelY = last ? separateLabels(y(at("wpm", last.second)), y(at("raw", last.second))) : null;
  const current = active === null ? null : history[active];
  const baseline = MARGIN.top + plotHeight;
  const timeStep = TIME_STEPS.find((step) => lastSecond / step <= 6) ?? 600;
  const timeTicks: number[] = [];
  for (let second = timeStep; second < lastSecond - timeStep * 0.25; second += timeStep) {
    if (second > firstSecond + timeStep * 0.25) timeTicks.push(second);
  }
  // The first seconds of a cumulative speed swing widely: the peak is taken after them.
  const settled = history.length > 6 ? history.slice(2) : history;
  const peak = settled.reduce((best, sample) => (sample.wpm > best.wpm ? sample : best));
  const average = last?.wpm ?? 0;
  const linePoints = smoothSeries(smoothed.wpm, SIGMA.wpm).map((point) => ({
    x: x(point.x),
    y: y(point.y),
  }));
  const area = `${smoothPath(linePoints)}L${String(x(lastSecond))},${String(baseline)}L${String(
    x(history[0]?.second ?? 0),
  )},${String(baseline)}Z`;

  const pick = (clientX: number, rect: DOMRect) => {
    const second = firstSecond + ((clientX - rect.left - MARGIN.left) / plotWidth) * span;
    let best = 0;
    history.forEach((sample, index) => {
      if (Math.abs(sample.second - second) < Math.abs((history[best]?.second ?? 0) - second))
        best = index;
    });
    setActive(best);
  };

  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    setActive((index) => {
      const from = index ?? (event.key === "ArrowRight" ? -1 : history.length);
      return Math.min(
        history.length - 1,
        Math.max(0, from + (event.key === "ArrowRight" ? 1 : -1)),
      );
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h3 className="sr-only">{title}</h3>
        {asTable ? (
          <span className="text-xs font-medium text-fg-muted">{title}</span>
        ) : (
          <div
            className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-fg-muted"
            aria-hidden="true"
          >
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 border-t-2 border-accent" /> wpm
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 border-t-2 border-chart-raw" /> raw
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-error" /> errors
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 border-t-[1.5px] border-dashed border-fg-subtle" /> average
            </span>
          </div>
        )}
        <button
          type="button"
          aria-pressed={asTable}
          onClick={() => {
            setAsTable(!asTable);
          }}
          className="text-xs font-medium text-fg-muted underline underline-offset-4 hover:text-accent"
        >
          {asTable ? "View as graph" : "View as table"}
        </button>
      </div>

      <div ref={container} className="relative">
        {asTable ? (
          <div className="max-h-72 overflow-auto rounded-lg border border-border">
            <table className="w-full text-left text-sm tabular-nums">
              <thead className="sticky top-0 bg-surface text-fg-muted">
                <tr>
                  {["Second", "WPM", "Raw", "Errors"].map((label) => (
                    <th key={label} scope="col" className="px-3 py-2 font-normal">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {history.map((sample) => (
                  <tr key={sample.second} className="border-t border-border">
                    <td className="px-3 py-1.5">{sample.second}</td>
                    <td className="px-3 py-1.5">{Math.round(sample.wpm)}</td>
                    <td className="px-3 py-1.5">{Math.round(sample.raw)}</td>
                    <td className="px-3 py-1.5">{sample.errors}</td>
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
              aria-label={`Speed over ${String(Math.round(lastSecond))} seconds: final ${String(Math.round(last?.wpm ?? 0))} wpm. Use the arrow keys to inspect each second.`}
              tabIndex={0}
              className="block overflow-visible outline-none focus-visible:rounded-md focus-visible:outline-2 focus-visible:outline-accent"
              onMouseMove={(event) => {
                pick(event.clientX, event.currentTarget.getBoundingClientRect());
              }}
              onMouseLeave={() => {
                setActive(null);
              }}
              onKeyDown={onKeyDown}
              onBlur={() => {
                setActive(null);
              }}
            >
              <defs>
                <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-accent)" stopOpacity={0.14} />
                  <stop offset="60%" stopColor="var(--color-accent)" stopOpacity={0.04} />
                  <stop offset="100%" stopColor="var(--color-accent)" stopOpacity={0} />
                </linearGradient>
              </defs>

              {/* Gridlines: dashed and quiet, the zero line solid. */}
              {tickValues.map((tick) => (
                <g key={tick}>
                  <line
                    x1={MARGIN.left}
                    x2={width - MARGIN.right}
                    y1={y(tick)}
                    y2={y(tick)}
                    className={tick === domain[0] ? "stroke-border" : "stroke-border/70"}
                    strokeDasharray={tick === domain[0] ? undefined : "2 5"}
                    strokeWidth={1}
                  />
                  <text
                    x={MARGIN.left - 10}
                    y={y(tick)}
                    dy="0.32em"
                    textAnchor="end"
                    className="fill-fg-subtle text-[11px] tabular-nums"
                  >
                    {tick}
                  </text>
                </g>
              ))}
              {/* Time axis: a tick mark and a label at each step. */}
              {timeTicks.map((second) => (
                <g key={second}>
                  <line
                    x1={x(second)}
                    x2={x(second)}
                    y1={baseline}
                    y2={baseline + 3}
                    className="stroke-border"
                    strokeWidth={1}
                  />
                  <text
                    x={x(second)}
                    y={HEIGHT - 8}
                    textAnchor="middle"
                    className="fill-fg-subtle text-[11px] tabular-nums"
                  >
                    {second} s
                  </text>
                </g>
              ))}
              {/* The test's start and end, at the axis ends. */}
              {[
                { second: firstSecond, anchor: "start" as const },
                { second: lastSecond, anchor: "end" as const },
              ].map(({ second, anchor }) => (
                <text
                  key={anchor}
                  x={x(second)}
                  y={HEIGHT - 8}
                  textAnchor={anchor}
                  className="fill-fg-subtle text-[11px] tabular-nums"
                >
                  {Math.round(second)}s
                </text>
              ))}

              <path d={area} fill={`url(#${gradient})`} />
              <path
                d={path("raw")}
                fill="none"
                strokeWidth={1.5}
                strokeLinejoin="round"
                strokeLinecap="round"
                className="stroke-chart-raw opacity-80"
              />
              <path
                data-series=""
                d={path("wpm")}
                pathLength={1}
                fill="none"
                strokeWidth={2.5}
                strokeLinejoin="round"
                strokeLinecap="round"
                className="tl-draw stroke-accent"
              />

              {/* The test's average speed. */}
              <line
                x1={MARGIN.left}
                x2={width - MARGIN.right}
                y1={y(average)}
                y2={y(average)}
                strokeDasharray="5 4"
                strokeWidth={1.5}
                className="stroke-fg-muted"
              />
              <g transform={`translate(${String(MARGIN.left + 6)} ${String(y(average) - 24)})`}>
                <title>Average {Math.round(average)} wpm</title>
                <rect width={44} height={20} rx={5} className="fill-fg-muted" />
                <text
                  x={22}
                  y={10}
                  dy="0.34em"
                  textAnchor="middle"
                  className="fill-surface text-[11px] font-semibold tabular-nums"
                >
                  ø {Math.round(average)}
                </text>
              </g>

              {/* The peak, labelled above its point. */}
              <g
                transform={`translate(${String(
                  Math.min(width - MARGIN.right - 32, Math.max(MARGIN.left + 32, x(peak.second))),
                )} ${String(y(at("wpm", peak.second)) - 22)})`}
              >
                <rect x={-30} y={-10} width={60} height={20} rx={6} className="fill-accent" />
                <text
                  y={0}
                  dy="0.34em"
                  textAnchor="middle"
                  className="fill-accent-fg text-[11px] font-semibold tabular-nums"
                >
                  Peak {Math.round(peak.wpm)}
                </text>
              </g>
              <circle
                cx={x(peak.second)}
                cy={y(at("wpm", peak.second))}
                r={5.5}
                strokeWidth={2.5}
                className="fill-surface stroke-accent"
              />
              {last && (
                <circle
                  cx={x(last.second)}
                  cy={y(at("wpm", last.second))}
                  r={4}
                  strokeWidth={2}
                  className="fill-accent stroke-surface"
                />
              )}

              {history.map((sample) =>
                sample.errors > 0 ? (
                  <circle
                    key={sample.second}
                    cx={x(sample.second)}
                    cy={baseline + 9}
                    r={Math.min(4, 2.5 + (sample.errors - 1) * 0.5)}
                    className="fill-error"
                  >
                    <title>
                      {sample.errors} {sample.errors === 1 ? "error" : "errors"} at {sample.second}s
                    </title>
                  </circle>
                ) : null,
              )}

              {labelY && (
                <>
                  <text
                    x={width - MARGIN.right + 6}
                    y={labelY[1]}
                    dy="0.32em"
                    className="fill-fg-muted text-[11px]"
                  >
                    raw
                  </text>
                  <text
                    x={width - MARGIN.right + 6}
                    y={labelY[0]}
                    dy="0.32em"
                    className="fill-fg-muted text-[11px]"
                  >
                    wpm
                  </text>
                </>
              )}

              {current && (
                <g>
                  <line
                    x1={x(current.second)}
                    x2={x(current.second)}
                    y1={MARGIN.top}
                    y2={MARGIN.top + plotHeight}
                    strokeDasharray="3 3"
                    className="stroke-fg-subtle"
                  />
                  <circle
                    cx={x(current.second)}
                    cy={y(at("raw", current.second))}
                    r={4}
                    strokeWidth={2}
                    className="fill-chart-raw stroke-surface"
                  />
                  <circle
                    cx={x(current.second)}
                    cy={y(at("wpm", current.second))}
                    r={4}
                    strokeWidth={2}
                    className="fill-accent stroke-surface"
                  />
                </g>
              )}
            </svg>
            {current && (
              <div
                // Moved with a transform, not `left`: following the pointer never shifts layout.
                className="pointer-events-none absolute top-2 left-0 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs shadow-lg will-change-transform"
                style={{
                  transform: `translate3d(${String(Math.min(width - 110, Math.max(0, x(current.second) + 12)))}px, 0, 0)`,
                }}
                role="status"
              >
                <p className="mb-0.5 font-semibold tabular-nums">{shortTime(current.second)}</p>
                <p className="flex items-center gap-1.5 tabular-nums">
                  <span className="size-1.5 rounded-full bg-accent" />
                  {Math.round(current.wpm)} WPM
                </p>
                <p className="flex items-center gap-1.5 text-fg-muted tabular-nums">
                  <span className="size-1.5 rounded-full bg-chart-raw" />
                  {Math.round(current.raw)} Raw
                </p>
                <p className="flex items-center gap-1.5 text-fg-muted tabular-nums">
                  <span className="size-1.5 rounded-full bg-error" />
                  {current.errors} {current.errors === 1 ? "Error" : "Errors"}
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
