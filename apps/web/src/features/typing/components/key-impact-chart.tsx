"use client";

import type { KeyImpact, WpmImpact } from "@typinglab/shared";
import Link from "next/link";
import { useState } from "react";

import { cx } from "@/lib/cx";

import { impactSlices, type ImpactSlice } from "../lib/impact-slices";
import { drillHrefForKey } from "../lib/insights";

/** Keys with slices of their own; the others share one. */
const PIE_KEYS = 6;
/** Keys listed under the pie before "more". */
const FIRST_KEYS = 6;
/** The pie, in its own units: a ring around the middle figure. */
const SIZE = 200;
const OUTER = 96;
const INNER = 56;

/** The two series, in the colours the keyboard above uses for errors and slow keys. */
const FILL = { wrong: "fill-error", slow: "fill-accent", other: "fill-fg-subtle" } as const;
const DOT = { wrong: "bg-error", slow: "bg-accent" } as const;

const keyName = (key: string) =>
  key === " " ? "Space" : key === "\n" ? "Enter" : key.toLocaleUpperCase();
const pressCount = (count: number) => `${String(count)} ${count === 1 ? "press" : "presses"}`;
const cost = (wpm: number) => (wpm > 0 && wpm < 0.1 ? "<0.1" : wpm.toFixed(1));
const loss = (wpm: number) => (wpm > 0 ? `−${cost(wpm)}` : "0.0");

/** A point on a circle; `turn` 0–1 clockwise from the top. */
function point(turn: number, radius: number): string {
  const angle = turn * 2 * Math.PI;
  const x = SIZE / 2 + radius * Math.sin(angle);
  const y = SIZE / 2 - radius * Math.cos(angle);
  return `${x.toFixed(2)},${y.toFixed(2)}`;
}

function ringPath({ from, to }: ImpactSlice): string {
  // A full circle has no start and end to draw an arc between: stop just short of it.
  const end = Math.min(to, from + 0.9999);
  const large = end - from > 0.5 ? 1 : 0;
  const outer = `A${String(OUTER)},${String(OUTER)} 0 ${String(large)} 1 ${point(end, OUTER)}`;
  const inner = `A${String(INNER)},${String(INNER)} 0 ${String(large)} 0 ${point(from, INNER)}`;
  return `M${point(from, OUTER)}${outer}L${point(end, INNER)}${inner}Z`;
}

/**
 * What each key cost in words per minute, as a pie of the speed lost: mistakes in one colour,
 * slow presses in the other, a slice per key. Beside it the measured speed and what the typing
 * could reach without those losses (`wpmImpact`), below it the keys, costliest first. Pointing
 * at a slice, or choosing a key, shows that key's figures in place of the summary.
 */
export function KeyImpactChart({
  impact,
  scope = "this test",
}: {
  impact: WpmImpact;
  /** What was measured, as in "the time lost in this test". */
  scope?: string;
}) {
  const [all, setAll] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);

  if (impact.keys.length === 0) {
    return (
      <p className="text-sm text-fg-muted">
        No key cost you noticeable speed: few mistakes, at an even pace.
      </p>
    );
  }

  const shown = hovered ?? picked;
  const active = impact.keys.find((key) => key.key === shown) ?? null;
  const slices = impactSlices(impact.keys, PIE_KEYS);
  const keys = all ? impact.keys : impact.keys.slice(0, FIRST_KEYS);
  const more = impact.keys.length - FIRST_KEYS;

  return (
    <div className="@container flex min-w-0 flex-col gap-5">
      <div
        className="grid items-center gap-x-8 gap-y-5 @sm:grid-cols-[11.5rem_minmax(0,1fr)]"
        onMouseLeave={() => {
          setHovered(null);
        }}
      >
        <svg
          viewBox={`0 0 ${String(SIZE)} ${String(SIZE)}`}
          role="img"
          aria-label={`Speed lost, by key: ${impact.keys
            .slice(0, PIE_KEYS)
            .map((key) => `${keyName(key.key)} ${cost(key.totalWpm)} wpm`)
            .join(", ")}`}
          className="mx-auto w-46 max-w-full"
        >
          {slices.map((slice) => {
            const middle = (slice.from + slice.to) / 2;
            const [x, y] = point(middle, (OUTER + INNER) / 2).split(",");
            return (
              <g
                key={slice.id}
                className={cx(
                  "transition-opacity duration-150",
                  slice.key !== null && "cursor-pointer",
                  active && slice.key !== active.key && "opacity-30",
                )}
                onMouseEnter={() => {
                  setHovered(slice.key);
                }}
                onClick={() => {
                  if (slice.key !== null) setPicked(picked === slice.key ? null : slice.key);
                }}
              >
                <path
                  d={ringPath(slice)}
                  className={cx(FILL[slice.kind], "stroke-bg", slice.key === null && "opacity-40")}
                  strokeWidth={2}
                />
                {slice.key !== null && slice.to - slice.from >= 0.06 && (
                  <text
                    x={x}
                    y={y}
                    dy="0.35em"
                    textAnchor="middle"
                    className={cx(
                      "pointer-events-none font-bold",
                      slice.key.trim() === "" ? "text-[9px]" : "text-[14px]",
                      slice.kind === "wrong" ? "fill-white" : "fill-accent-fg",
                    )}
                  >
                    {keyName(slice.key)}
                  </text>
                )}
              </g>
            );
          })}
          <text
            x={SIZE / 2}
            y={SIZE / 2 - 2}
            textAnchor="middle"
            className="fill-fg text-[25px] font-bold tabular-nums"
          >
            −{cost(active ? active.totalWpm : impact.recoverableWpm)}
          </text>
          <text
            x={SIZE / 2}
            y={SIZE / 2 + 17}
            textAnchor="middle"
            className="fill-fg-muted text-[12px]"
          >
            wpm lost
          </text>
        </svg>

        {/* Both take the same place, so nothing moves while pointing around the pie. */}
        <div className="grid min-w-0">
          <div className={cx("col-start-1 row-start-1", active && "invisible")}>
            <Summary impact={impact} />
          </div>
          <div className="col-start-1 row-start-1" aria-live="polite">
            {active && <KeyFigures impact={active} />}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-fg-muted">
          <span className="font-medium text-fg">Costliest keys</span>
          {(["wrong", "slow"] as const).map((kind) => (
            <span key={kind} className="inline-flex items-center gap-1.5">
              <span className={cx("size-2.5 rounded-full", DOT[kind])} aria-hidden="true" />
              {kind === "wrong" ? "Wrong keys" : "Slow keys"}
            </span>
          ))}
        </div>
        <ol className="flex flex-wrap gap-2" aria-label="Keys by speed lost, costliest first">
          {keys.map((key) => (
            <li key={key.key}>
              <button
                type="button"
                aria-pressed={picked === key.key}
                aria-label={describe(key)}
                onMouseEnter={() => {
                  setHovered(key.key);
                }}
                onMouseLeave={() => {
                  setHovered(null);
                }}
                onClick={() => {
                  setPicked(picked === key.key ? null : key.key);
                }}
                className={cx(
                  "flex items-center gap-1.5 rounded-lg border bg-surface px-2 py-1 text-xs tabular-nums",
                  active?.key === key.key ? "border-accent" : "border-border",
                )}
              >
                <span
                  className={cx(
                    "size-2 rounded-full",
                    DOT[key.wrongWpm >= key.slowWpm ? "wrong" : "slow"],
                  )}
                />
                <span className="font-semibold">{keyName(key.key)}</span>
                <span className="text-fg-muted">−{cost(key.totalWpm)}</span>
              </button>
            </li>
          ))}
          {more > 0 && (
            <li>
              <button
                type="button"
                aria-expanded={all}
                onClick={() => {
                  setAll(!all);
                }}
                className="rounded-lg px-2 py-1 text-xs font-medium text-fg-muted underline underline-offset-4 hover:text-accent"
              >
                {all ? "Show fewer" : `${String(more)} more`}
              </button>
            </li>
          )}
        </ol>
        <p className="max-w-prose text-xs text-fg-muted">
          Estimated from the time lost in {scope} to mistakes, corrections and presses over 1.5×
          your usual time. A guide to what to practise, not a promise.
        </p>
      </div>
    </div>
  );
}

function Summary({ impact }: { impact: WpmImpact }) {
  // Rounded first, so the three figures add up as shown.
  const current = Number(impact.currentWpm.toFixed(1));
  const recoverable = Number(impact.recoverableWpm.toFixed(1));
  const rows = [
    { label: "Current WPM", note: "measured", value: current.toFixed(1) },
    { label: "Recoverable WPM", note: "estimate", value: `+${recoverable.toFixed(1)}` },
    { label: "Potential WPM", note: "estimate", value: (current + recoverable).toFixed(1) },
  ];
  return (
    <dl className="flex flex-col">
      {rows.map((row, index) => (
        <div
          key={row.label}
          className={cx(
            "flex items-baseline justify-between gap-3 py-2",
            index > 0 && "border-t border-border",
          )}
        >
          <dt className="text-sm">
            {row.label} <span className="block text-xs text-fg-muted">{row.note}</span>
          </dt>
          <dd className={cx("text-xl font-semibold tabular-nums", index === 1 && "text-accent")}>
            {row.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function describe(key: KeyImpact): string {
  return `${keyName(key.key)} ${loss(key.totalWpm)} wpm, estimated. Wrong: ${pressCount(key.wrong)}, ${cost(key.wrongWpm)} wpm. Slow: ${pressCount(key.slow)}, ${cost(key.slowWpm)} wpm.`;
}

function KeyFigures({ impact }: { impact: KeyImpact }) {
  const drill = drillHrefForKey(impact.key);
  const rows = [
    { kind: "wrong", label: "Wrong", count: impact.wrong, wpm: impact.wrongWpm },
    { kind: "slow", label: "Slow", count: impact.slow, wpm: impact.slowWpm },
  ] as const;
  return (
    <div className="flex flex-col text-sm tabular-nums">
      <p className="flex items-baseline justify-between gap-3 pb-1.5">
        <span className="text-xl font-semibold">{keyName(impact.key)}</span>
        {drill && (
          <Link href={drill} className="text-xs font-medium text-accent hover:underline">
            Practise this key →
          </Link>
        )}
      </p>
      {rows.map((row) => (
        <p key={row.kind} className="flex items-center gap-2 border-t border-border py-1.5">
          <span className={cx("size-2.5 rounded-full", DOT[row.kind])} aria-hidden="true" />
          {row.label}
          <span className="text-xs text-fg-muted">{pressCount(row.count)}</span>
          <span className="ms-auto font-medium">{loss(row.wpm)} wpm</span>
        </p>
      ))}
      <p className="flex justify-between border-t border-border pt-1.5 font-semibold">
        Total <span>−{cost(impact.totalWpm)} wpm</span>
      </p>
    </div>
  );
}
