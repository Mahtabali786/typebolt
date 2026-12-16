"use client";

import type { KeyboardLayout } from "@typinglab/shared";

import { LAYOUT_ROWS } from "@/features/typing/lib/keyboard-layouts";

import { MIN_PRESSES, type HeatMetric, type PhysicalKeyStat } from "../lib/heatmap";

/** Accuracy bands for the mistakes view, worst first (the legend under the key details). */
export const ACCURACY_BANDS = [
  { below: 70, label: "< 70%", mix: 100 },
  { below: 85, label: "70–85%", mix: 70 },
  { below: 95, label: "85–95%", mix: 42 },
  { below: 101, label: "95–100%", mix: 16 },
] as const;

export function bandOf(accuracy: number) {
  return ACCURACY_BANDS.find((band) => accuracy < band.below) ?? ACCURACY_BANDS[3];
}

const tint = (mix: number) =>
  `color-mix(in srgb, var(--an) ${String(mix)}%, var(--tl-surface-muted))`;

function colourOf(
  metric: HeatMetric,
  stat: PhysicalKeyStat | undefined,
  intensity: number | undefined,
): { background?: string; color?: string | undefined } {
  if (!stat || stat.presses < MIN_PRESSES) return {};
  if (metric === "mistakes") {
    const band = bandOf(stat.accuracy);
    return {
      background: tint(band.mix),
      color: band.mix >= 70 ? "var(--tl-accent-fg)" : undefined,
    };
  }
  if (intensity === undefined) return {};
  const mix = Math.round(12 + intensity * 80);
  return { background: tint(mix), color: mix >= 62 ? "var(--tl-accent-fg)" : undefined };
}

interface Cap {
  label: string;
  /** Width in keys. */
  units: number;
  /** "row:column" for character keys; none for modifiers. */
  id?: string;
}

function rowsFor(layout: KeyboardLayout): Cap[][] {
  const rows = LAYOUT_ROWS[layout].base;
  const chars = (index: number): Cap[] =>
    Array.from(rows[index] ?? "").map((char, column) => ({
      label: char,
      units: 1,
      id: `${String(index)}:${String(column)}`,
    }));
  const length = (index: number) => Array.from(rows[index] ?? "").length;
  return [
    [...chars(0), { label: "Backspace", units: 15 - length(0) }],
    [{ label: "Tab", units: 15 - length(1) }, ...chars(1)],
    [{ label: "Caps", units: 1.75 }, ...chars(2), { label: "Enter", units: 13.25 - length(2) }],
    [{ label: "Shift", units: 2.25 }, ...chars(3), { label: "Shift", units: 12.75 - length(3) }],
    [
      { label: "Ctrl", units: 1.4 },
      { label: "Win", units: 1.25 },
      { label: "Alt", units: 1.25 },
      { label: "Space", units: 7.2 },
      { label: "Alt", units: 1.25 },
      { label: "Win", units: 1.25 },
      { label: "Ctrl", units: 1.4 },
    ],
  ];
}

/**
 * A whole keyboard coloured by one metric. Character keys are buttons: hover, focus or tap
 * one to see its numbers beside the map.
 */
export function HeatmapBoard({
  layout,
  stats,
  heat,
  metric,
  selected,
  onSelect,
}: {
  layout: KeyboardLayout;
  stats: ReadonlyMap<string, PhysicalKeyStat>;
  heat: ReadonlyMap<string, number>;
  metric: HeatMetric;
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="an-board mx-auto flex w-full max-w-[56rem] flex-col gap-1 rounded-xl bg-[color-mix(in_srgb,var(--tl-surface-muted)_45%,transparent)] p-2 sm:gap-1.5 sm:p-3">
      {rowsFor(layout).map((row, rowIndex) => (
        <div key={rowIndex} className="flex gap-1">
          {row.map((cap, index) => {
            const style = { flex: `${String(cap.units)} 1 0%` };
            if (!cap.id) {
              return (
                <span
                  key={`${cap.label}-${String(index)}`}
                  className="an-key min-w-0 truncate px-1"
                  data-mod=""
                  style={style}
                  aria-hidden="true"
                >
                  {cap.label === "Win" ? "⊞" : cap.label}
                </span>
              );
            }
            const id = cap.id;
            const stat = stats.get(id);
            const colour = colourOf(metric, stat, heat.get(id));
            const label = stat
              ? `${cap.label}: ${stat.accuracy.toFixed(1)}% accuracy, ${String(Math.round(stat.averageLatencyMs))} ms, ${String(stat.presses)} presses`
              : `${cap.label}: not typed in this period`;
            return (
              <button
                key={id}
                type="button"
                className="an-key min-w-0 uppercase"
                aria-label={label}
                aria-pressed={selected === id}
                style={{ ...style, ...colour }}
                onMouseEnter={() => {
                  onSelect(id);
                }}
                onFocus={() => {
                  onSelect(id);
                }}
                onClick={() => {
                  onSelect(id);
                }}
              >
                {cap.label}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
