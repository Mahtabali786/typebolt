/** Axis and label helpers shared by every chart. */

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
