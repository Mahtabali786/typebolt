"use client";

import type { SpeedSample } from "@typinglab/shared";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

import { niceScale, separateLabels } from "@/components/charts/scale";
import { smoothPath } from "@/components/charts/smooth-path";
import { smoothedAt, smoothSeries } from "@/components/charts/smooth-series";

/** Smoothing per line, in seconds (see `smoothedAt`). */
const SIGMA = { wpm: 0.8, raw: 1.6 } as const;
import { cx } from "@/lib/cx";

const HEIGHT = 280;
/** Bottom margin holds the error strip (just under the axis) and the time labels. */
const MARGIN = { top: 34, right: 44, bottom: 46, left: 40 };
const ERROR_STRIP_OFFSET = 12;
/** Time ticks: the first step that gives at most six labels. */
const TIME_STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600];

/**
 * Speed through the test: cumulative net WPM (a smooth line over a soft fill) and per-second
 * raw WPM on one axis from zero, with dashed gridlines, ticked time axis, the peak, the
 * test's average as a dashed line, and error markers. Includes a crosshair tooltip (mouse and
 * arrow keys) and a table view.
 */
export function SpeedChart({ history }: { history: SpeedSample[] }) {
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

  // The average's badge (46×18) goes where it is farthest from both lines, just above or
  // below the average line, so the lines (which now start at the axis) never run under it.
  const averageBadge = (() => {
    let best = { x: MARGIN.left + 6, y: y(average) + 10, room: -Infinity };
    const lineYs = (left: number, right: number) =>
      history
        .filter((sample) => x(sample.second) >= left - 6 && x(sample.second) <= right + 6)
        .flatMap((sample) => [y(at("wpm", sample.second)), y(at("raw", sample.second))]);
    for (let left = MARGIN.left + 6; left <= width - MARGIN.right - 52; left += 12) {
      const ys = lineYs(left, left + 46);
      for (const top of [y(average) + 8, y(average) - 26]) {
        if (top < MARGIN.top || top + 18 > baseline) continue;
        const room = Math.min(
          ...ys.map((lineY) => Math.max(top - lineY, lineY - (top + 18), -1)),
          99,
        );
        if (room > best.room) best = { x: left, y: top, room };
      }
    }
    return best;
  })();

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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4 text-xs text-fg-muted" aria-hidden={asTable}>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded-full bg-accent" /> wpm
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded-full bg-chart-raw opacity-60" /> raw
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-error" /> errors
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t-[1.5px] border-dashed border-fg-muted" /> average
          </span>
        </div>
        <button
          type="button"
          className="text-xs font-medium text-fg-muted underline underline-offset-4 hover:text-fg"
          onClick={() => {
            setAsTable((value) => !value);
          }}
        >
          {asTable ? "View as chart" : "View as table"}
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
                    y2={baseline + 5}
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

              <path d={area} fill={`url(#${gradient})`} />
              <path
                data-series=""
                d={path("raw")}
                pathLength={1}
                fill="none"
                strokeWidth={1.5}
                strokeLinejoin="round"
                strokeLinecap="round"
                className="tl-draw stroke-chart-raw opacity-60"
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
              <g transform={`translate(${String(averageBadge.x)} ${String(averageBadge.y)})`}>
                <rect width={46} height={18} rx={5} className="fill-fg-muted" />
                <text
                  x={23}
                  y={9}
                  dy="0.34em"
                  textAnchor="middle"
                  className="fill-bg text-[11px] font-semibold tabular-nums"
                >
                  Ø {Math.round(average)}
                </text>
              </g>

              {/* The peak, labelled above its point. */}
              <g
                transform={`translate(${String(
                  Math.min(width - MARGIN.right - 38, Math.max(MARGIN.left + 38, x(peak.second))),
                )} ${String(y(at("wpm", peak.second)) - 22)})`}
              >
                <rect x={-36} y={-10} width={72} height={20} rx={10} className="fill-accent" />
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
                    cy={baseline + ERROR_STRIP_OFFSET}
                    r={3.5}
                    strokeWidth={1.5}
                    className="fill-error stroke-surface"
                  />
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
                className={cx(
                  "pointer-events-none absolute top-2 w-36 rounded-lg border border-border bg-surface px-3 py-2 text-xs shadow-lg",
                )}
                style={{ left: Math.min(width - 150, Math.max(0, x(current.second) + 12)) }}
                role="status"
              >
                <p className="mb-1 text-fg-muted">Second {current.second}</p>
                <p className="flex justify-between">
                  <span className="text-fg-muted">wpm</span>
                  <span className="font-semibold tabular-nums">{Math.round(current.wpm)}</span>
                </p>
                <p className="flex justify-between">
                  <span className="text-fg-muted">raw</span>
                  <span className="font-semibold tabular-nums">{Math.round(current.raw)}</span>
                </p>
                <p className="flex justify-between">
                  <span className="text-fg-muted">errors</span>
                  <span className="font-semibold tabular-nums">{current.errors}</span>
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
