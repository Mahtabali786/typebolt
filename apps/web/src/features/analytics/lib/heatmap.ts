import type { KeyAnalytics, KeyboardLayout } from "@typinglab/shared";

import { locateKey } from "@/features/typing/lib/keyboard-layouts";

/** Keyboard heatmap maths: aggregate per physical key, then scale one metric to 0–1. */

export const HEAT_METRICS = ["mistakes", "speed", "usage", "strength"] as const;
export type HeatMetric = (typeof HEAT_METRICS)[number];

/** Below this, a key's numbers are too noisy to colour. */
export const MIN_PRESSES = 5;

export interface PhysicalKeyStat {
  /** "row:column" on the physical grid. */
  id: string;
  chars: string[];
  presses: number;
  errors: number;
  accuracy: number;
  averageLatencyMs: number;
}

/** Folds characters typed on the same physical key ("a" and "A") together. */
export function byPhysicalKey(
  keys: readonly KeyAnalytics[],
  layout: KeyboardLayout,
): Map<string, PhysicalKeyStat> {
  const totals = new Map<
    string,
    { chars: string[]; presses: number; errors: number; latency: number }
  >();
  for (const key of keys) {
    const location = locateKey(key.key, layout);
    if (!location) continue;
    const id = `${String(location.row)}:${String(location.column)}`;
    const total = totals.get(id) ?? { chars: [], presses: 0, errors: 0, latency: 0 };
    total.chars.push(key.key);
    total.presses += key.presses;
    total.errors += key.errors;
    total.latency += key.averageLatencyMs * key.presses;
    totals.set(id, total);
  }
  return new Map(
    [...totals].map(([id, total]) => [
      id,
      {
        id,
        chars: total.chars,
        presses: total.presses,
        errors: total.errors,
        accuracy: total.presses > 0 ? (100 * (total.presses - total.errors)) / total.presses : 0,
        averageLatencyMs: total.presses > 0 ? total.latency / total.presses : 0,
      },
    ]),
  );
}

const normalise = (value: number, min: number, max: number) =>
  max > min ? (value - min) / (max - min) : 0.5;

/**
 * Intensity 0–1 per key for a metric, relative to the user's own keys:
 * mistakes = error rate (capped at 20%), speed = slowness, usage = share of presses,
 * strength = accurate and fast (average of accuracy and quickness).
 * Keys under MIN_PRESSES get no intensity (shown as "too little data").
 */
export function intensities(
  stats: ReadonlyMap<string, PhysicalKeyStat>,
  metric: HeatMetric,
): Map<string, number> {
  const usable = [...stats.values()].filter((stat) => stat.presses >= MIN_PRESSES);
  if (usable.length === 0) return new Map();
  const latencies = usable.map((stat) => stat.averageLatencyMs);
  const accuracies = usable.map((stat) => stat.accuracy);
  const [minLatency, maxLatency] = [Math.min(...latencies), Math.max(...latencies)];
  const [minAccuracy, maxAccuracy] = [Math.min(...accuracies), Math.max(...accuracies)];
  const maxPresses = Math.max(...usable.map((stat) => stat.presses));

  return new Map(
    usable.map((stat) => {
      let value: number;
      switch (metric) {
        case "mistakes":
          value = Math.min(1, (100 - stat.accuracy) / 20);
          break;
        case "speed":
          value = normalise(stat.averageLatencyMs, minLatency, maxLatency);
          break;
        case "usage":
          value = stat.presses / maxPresses;
          break;
        case "strength":
          value =
            (normalise(stat.accuracy, minAccuracy, maxAccuracy) +
              (1 - normalise(stat.averageLatencyMs, minLatency, maxLatency))) /
            2;
          break;
      }
      return [stat.id, Math.max(0, Math.min(1, value))];
    }),
  );
}
