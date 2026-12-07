"use client";

import type { SpeedSample } from "@typinglab/shared";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";

import { cx } from "@/lib/cx";

const HEIGHT = 236;
/** Bottom margin holds the error strip (below the plot) and the time labels. */
const MARGIN = { top: 16, right: 48, bottom: 44, left: 40 };
const ERROR_STRIP_OFFSET = 10;
const LABEL_GAP = 14;

/** A "nice" axis: steps of 1, 2 or 5 × 10ⁿ, with the top rounded up to a whole step. */
export function niceScale(
  values: number[],
  targetTicks = 4,
): { low: number; high: number; step: number } {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const low = Math.max(0, min * 0.9);
  const rough = Math.max(1, (max * 1.05 - low) / targetTicks);
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = ([1, 2, 5, 10].find((factor) => factor * magnitude >= rough) ?? 10) * magnitude;
  const niceLow = Math.floor(low / step) * step;
  return {
    low: niceLow,
    high: Math.max(niceLow + step, Math.ceil((max * 1.05) / step) * step),
    step,
  };
}

/** Pushes two label positions apart so they keep at least `gap` pixels between them. */
export function separateLabels(a: number, b: number, gap = LABEL_GAP): [number, number] {
  if (Math.abs(a - b) >= gap) return [a, b];
  const middle = (a + b) / 2;
  return a <= b ? [middle - gap / 2, middle + gap / 2] : [middle + gap / 2, middle - gap / 2];
}

/**
 * Speed through the test: cumulative net WPM and per-second raw WPM on one shared axis,
 * with error markers. Includes a crosshair tooltip (mouse and arrow keys) and a table view.
 */
export function SpeedChart({ history }: { history: SpeedSample[] }) {
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [active, setActive] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);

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

  const scale = niceScale(history.flatMap((sample) => [sample.wpm, sample.raw]));
  const domain: [number, number] = [scale.low, scale.high];
  const tickValues: number[] = [];
  for (let tick = scale.low; tick <= scale.high + 1e-9; tick += scale.step) tickValues.push(tick);
  const plotWidth = width - MARGIN.left - MARGIN.right;
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const lastSecond = history.at(-1)?.second ?? 1;
  const x = (second: number) => MARGIN.left + (second / lastSecond) * plotWidth;
  const y = (value: number) =>
    MARGIN.top +
    plotHeight -
    ((Math.min(value, domain[1]) - domain[0]) / (domain[1] - domain[0])) * plotHeight;
  const path = (key: "wpm" | "raw") =>
    history
      .map(
        (sample, index) =>
          `${index === 0 ? "M" : "L"}${x(sample.second).toFixed(1)},${y(sample[key]).toFixed(1)}`,
      )
      .join("");

  const last = history.at(-1);
  const labelY = last ? separateLabels(y(last.wpm), y(last.raw)) : null;
  const current = active === null ? null : history[active];

  const pick = (clientX: number, rect: DOMRect) => {
    const second = ((clientX - rect.left - MARGIN.left) / plotWidth) * lastSecond;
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
            <span className="h-0.5 w-4 rounded-full bg-chart-raw" /> raw
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-error" /> errors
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
              {tickValues.map((tick) => (
                <g key={tick}>
                  <line
                    x1={MARGIN.left}
                    x2={width - MARGIN.right}
                    y1={y(tick)}
                    y2={y(tick)}
                    className="stroke-border"
                    strokeWidth={1}
                  />
                  <text
                    x={MARGIN.left - 8}
                    y={y(tick)}
                    dy="0.32em"
                    textAnchor="end"
                    className="fill-fg-subtle text-[11px] tabular-nums"
                  >
                    {tick}
                  </text>
                </g>
              ))}
              {[
                ...new Set([
                  1,
                  Math.round(lastSecond / 3),
                  Math.round((2 * lastSecond) / 3),
                  Math.floor(lastSecond),
                ]),
              ]
                .filter((second) => second >= 1)
                .map((second) => (
                  <text
                    key={second}
                    x={x(second)}
                    y={HEIGHT - 8}
                    textAnchor="middle"
                    className="fill-fg-subtle text-[11px] tabular-nums"
                  >
                    {second}s
                  </text>
                ))}

              <path
                d={path("raw")}
                fill="none"
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
                className="stroke-chart-raw"
              />
              <path
                d={path("wpm")}
                fill="none"
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
                className="stroke-accent"
              />

              {history.map((sample) =>
                sample.errors > 0 ? (
                  <circle
                    key={sample.second}
                    cx={x(sample.second)}
                    cy={MARGIN.top + plotHeight + ERROR_STRIP_OFFSET}
                    r={4}
                    strokeWidth={2}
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
                    cy={y(current.raw)}
                    r={4}
                    strokeWidth={2}
                    className="fill-chart-raw stroke-surface"
                  />
                  <circle
                    cx={x(current.second)}
                    cy={y(current.wpm)}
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
