export interface CurvePoint {
  x: number;
  y: number;
}

const round = (value: number) => Math.round(value * 10) / 10;

/**
 * One smooth path through the points, top to bottom. Each stretch is a cubic Bézier whose
 * handles run straight down from one point and straight up into the next, so the line
 * leaves and enters every point vertically: a steady, wave-like bend with no kinks.
 */
export function curveSegments(points: readonly CurvePoint[]): string[] {
  const segments: string[] = [];
  for (let index = 1; index < points.length; index += 1) {
    const from = points[index - 1];
    const to = points[index];
    if (!from || !to) continue;
    const handle = (to.y - from.y) * 0.55;
    segments.push(
      `M${String(round(from.x))} ${String(round(from.y))}C${String(round(from.x))} ${String(round(from.y + handle))} ${String(round(to.x))} ${String(round(to.y - handle))} ${String(round(to.x))} ${String(round(to.y))}`,
    );
  }
  return segments;
}

/** The whole curve as one path: the segments joined, each continuing from the last. */
export function curvePath(points: readonly CurvePoint[]): string {
  return curveSegments(points)
    .map((segment, index) => (index === 0 ? segment : segment.replace(/^M[^C]+/, "")))
    .join("");
}

/**
 * How far along the curve (in length) it reaches the height `y`, from each point's height
 * and the length of each segment. Between points it's interpolated by height.
 */
export function lengthAtY(
  points: readonly CurvePoint[],
  lengths: readonly number[],
  y: number,
): number {
  let total = 0;
  for (let index = 1; index < points.length; index += 1) {
    const from = points[index - 1];
    const to = points[index];
    const length = lengths[index - 1] ?? 0;
    if (!from || !to) continue;
    if (y <= to.y) {
      const span = to.y - from.y;
      const share = span <= 0 ? 1 : Math.min(1, Math.max(0, (y - from.y) / span));
      return total + share * length;
    }
    total += length;
  }
  return total;
}
