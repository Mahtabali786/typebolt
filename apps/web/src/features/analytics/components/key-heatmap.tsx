"use client";

import type { KeyAnalytics, KeyboardLayout } from "@typinglab/shared";
import { useMemo, useState } from "react";

import { SegmentedControl } from "@/components/ui/segmented-control";
import { LAYOUT_ROWS } from "@/features/typing/lib/keyboard-layouts";
import { cx } from "@/lib/cx";

import {
  byPhysicalKey,
  HEAT_METRICS,
  intensities,
  MIN_PRESSES,
  type HeatMetric,
  type PhysicalKeyStat,
} from "../lib/heatmap";

const ROW_OFFSET = [0, 0.5, 0.75, 1.25];

/** Each metric is a sequential scale in a single hue (light → strong). */
const METRIC = {
  mistakes: {
    label: "Mistakes",
    color: "var(--color-error)",
    low: "Accurate",
    high: "Often mistyped",
    strongText: "text-white",
  },
  // Amber is light at full strength, so its strong end keeps dark text for contrast.
  speed: {
    label: "Slow keys",
    color: "var(--color-warning)",
    low: "Fast",
    high: "Slow",
    strongText: "text-black",
  },
  usage: {
    label: "Usage",
    color: "var(--color-accent)",
    low: "Rarely typed",
    high: "Most typed",
    strongText: "text-white",
  },
  strength: {
    label: "Strong keys",
    color: "var(--color-success)",
    low: "Weaker",
    high: "Strongest",
    strongText: "text-white",
  },
} as const satisfies Record<
  HeatMetric,
  { label: string; color: string; low: string; high: string; strongText: string }
>;

const fill = (color: string, intensity: number) =>
  `color-mix(in oklab, ${color} ${String(Math.round(12 + intensity * 78))}%, var(--color-surface-muted))`;

function describe(char: string, stat: PhysicalKeyStat | undefined): string {
  if (!stat) return `${char}: not typed in this period`;
  return `${char}: ${stat.accuracy.toFixed(1)}% accuracy, ${String(Math.round(stat.averageLatencyMs))} ms average, ${String(stat.presses)} presses`;
}

/**
 * Interactive keyboard heatmap over a period: switch between mistakes, speed, usage and
 * strength; hover, focus or click a key for its numbers. Keys are buttons with full text
 * labels, so the map is usable with a keyboard and a screen reader.
 */
export function KeyHeatmap({
  keys,
  layout,
}: {
  keys: readonly KeyAnalytics[];
  layout: KeyboardLayout;
}) {
  const [metric, setMetric] = useState<HeatMetric>("mistakes");
  const [selected, setSelected] = useState<string | null>(null);
  const stats = useMemo(() => byPhysicalKey(keys, layout), [keys, layout]);
  const heat = useMemo(() => intensities(stats, metric), [stats, metric]);
  const rows = LAYOUT_ROWS[layout].base;
  const detail = selected ? stats.get(selected) : undefined;
  const scale = METRIC[metric];

  return (
    <div className="flex flex-col gap-4">
      <SegmentedControl
        label="Heatmap metric"
        options={HEAT_METRICS.map((value) => ({ value, label: METRIC[value].label }))}
        value={metric}
        onChange={setMetric}
      />

      <div className="flex flex-wrap items-start gap-6">
        <div className="inline-flex flex-col gap-1.5 rounded-xl border border-border bg-surface p-2.5 [--key:2.4rem] max-sm:[--key:1.75rem]">
          {rows.map((row, rowIndex) => (
            <div
              key={row}
              className="flex gap-1.5"
              style={{
                paddingInlineStart: `calc(${String(ROW_OFFSET[rowIndex] ?? 0)} * var(--key))`,
              }}
            >
              {Array.from(row).map((char, column) => {
                const id = `${String(rowIndex)}:${String(column)}`;
                const stat = stats.get(id);
                const intensity = heat.get(id);
                const insufficient = stat !== undefined && intensity === undefined;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-label={describe(char, stat)}
                    aria-pressed={selected === id}
                    onMouseEnter={() => {
                      setSelected(id);
                    }}
                    onFocus={() => {
                      setSelected(id);
                    }}
                    onClick={() => {
                      setSelected(id);
                    }}
                    className={cx(
                      "flex size-(--key) items-center justify-center rounded-md font-mono text-xs transition-colors",
                      selected === id && "ring-2 ring-fg ring-offset-1 ring-offset-surface",
                      insufficient && "border border-dashed border-fg-subtle/60",
                      intensity !== undefined && intensity > 0.55
                        ? scale.strongText
                        : "text-fg-muted",
                    )}
                    style={{
                      background:
                        intensity === undefined ? undefined : fill(scale.color, intensity),
                    }}
                  >
                    {char}
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        <div
          className="min-w-48 flex-1 rounded-xl border border-border bg-surface p-4 text-sm"
          aria-live="polite"
        >
          {detail ? (
            <>
              <p className="font-mono text-2xl font-semibold">{detail.chars.join(" ")}</p>
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
                <dt className="text-fg-muted">Accuracy</dt>
                <dd className="text-end tabular-nums">{detail.accuracy.toFixed(1)}%</dd>
                <dt className="text-fg-muted">Average time</dt>
                <dd className="text-end tabular-nums">{Math.round(detail.averageLatencyMs)} ms</dd>
                <dt className="text-fg-muted">Presses</dt>
                <dd className="text-end tabular-nums">{detail.presses}</dd>
                <dt className="text-fg-muted">Mistakes</dt>
                <dd className="text-end tabular-nums">{detail.errors}</dd>
              </dl>
              {detail.presses < MIN_PRESSES && (
                <p className="mt-3 text-xs text-fg-muted">Too few presses to judge this key yet.</p>
              )}
            </>
          ) : (
            <p className="text-fg-muted">
              Hover, tap or tab to a key to see its accuracy, speed and usage.
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-fg-muted">
        <span className="inline-flex items-center gap-2">
          {scale.low}
          <span
            aria-hidden="true"
            className="h-2 w-32 rounded-full"
            style={{
              background: `linear-gradient(to right, ${fill(scale.color, 0)}, ${fill(scale.color, 1)})`,
            }}
          />
          {scale.high}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="size-3 rounded-sm border border-dashed border-fg-subtle/60"
          />
          Under {MIN_PRESSES} presses
        </span>
      </div>
    </div>
  );
}
