import type { ChartPoint } from "./smooth-path";

/**
 * Gaussian smoothing of a noisy series (per-second typing speed swings a lot between
 * seconds): each value becomes a weighted average of its neighbours, the nearest counting
 * most. `sigma` is in x units (seconds). Near the ends the weights renormalise, so the
 * line neither sags nor jumps there.
 */
export function smoothedAt(points: readonly ChartPoint[], sigma: number, at: number): number {
  if (sigma <= 0) return points.find((point) => point.x === at)?.y ?? 0;
  let total = 0;
  let weights = 0;
  for (const point of points) {
    const distance = (point.x - at) / sigma;
    if (Math.abs(distance) > 4) continue;
    const weight = Math.exp(-0.5 * distance * distance);
    total += weight * point.y;
    weights += weight;
  }
  return weights > 0 ? total / weights : 0;
}

/**
 * The smoothed series sampled densely (`perUnit` points per x unit) from the first x to the
 * last: many control points, so the drawn curve follows the smoothing rather than bending
 * hard at each raw sample.
 */
export function smoothSeries(
  points: readonly ChartPoint[],
  sigma: number,
  perUnit = 4,
): ChartPoint[] {
  const first = points[0];
  const last = points.at(-1);
  if (!first || !last || points.length < 3) return [...points];
  const steps = Math.max(2, Math.ceil((last.x - first.x) * perUnit));
  const result: ChartPoint[] = [];
  for (let index = 0; index <= steps; index += 1) {
    const at = first.x + ((last.x - first.x) * index) / steps;
    result.push({ x: at, y: smoothedAt(points, sigma, at) });
  }
  return result;
}
