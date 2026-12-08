export interface ChartPoint {
  x: number;
  y: number;
}

const round = (value: number) => String(Math.round(value * 100) / 100);

/** d3's slope at an end point, from the secant and the neighbouring tangent. */
const endSlope = (from: ChartPoint, to: ChartPoint, tangent: number) => {
  const h = to.x - from.x;
  return h ? ((3 * (to.y - from.y)) / h - tangent) / 2 : tangent;
};

/**
 * An SVG path through the points as a monotone cubic curve (Fritsch–Carlson, the same curve
 * as d3's `curveMonotoneX`). It passes through every data point exactly and never overshoots
 * between two of them, so a smooth line shows no peak or dip that the data doesn't have.
 * Points must be ordered by x.
 */
export function smoothPath(points: readonly ChartPoint[]): string {
  const n = points.length;
  const first = points[0];
  if (!first) return "";
  if (n === 1) return `M${round(first.x)},${round(first.y)}`;
  const second = points[1];
  if (n === 2 && second) {
    return `M${round(first.x)},${round(first.y)}L${round(second.x)},${round(second.y)}`;
  }

  const at = (index: number) => points[index] ?? first;
  // Secant slope of each segment.
  const secants: number[] = [];
  for (let index = 0; index < n - 1; index += 1) {
    const h = at(index + 1).x - at(index).x;
    secants.push(h ? (at(index + 1).y - at(index).y) / h : 0);
  }
  // Tangent at each inner point: zero at a local extreme, otherwise limited so the curve
  // stays within the two neighbouring values.
  const tangents = new Array<number>(n).fill(0);
  for (let index = 1; index < n - 1; index += 1) {
    const s0 = secants[index - 1] ?? 0;
    const s1 = secants[index] ?? 0;
    const h0 = at(index).x - at(index - 1).x;
    const h1 = at(index + 1).x - at(index).x;
    const p = (s0 * h1 + s1 * h0) / (h0 + h1 || 1);
    tangents[index] =
      (Math.sign(s0) + Math.sign(s1)) * Math.min(Math.abs(s0), Math.abs(s1), 0.5 * Math.abs(p)) ||
      0;
  }
  tangents[0] = endSlope(at(0), at(1), tangents[1] ?? 0);
  tangents[n - 1] = endSlope(at(n - 2), at(n - 1), tangents[n - 2] ?? 0);

  let path = `M${round(first.x)},${round(first.y)}`;
  for (let index = 0; index < n - 1; index += 1) {
    const a = at(index);
    const b = at(index + 1);
    const third = (b.x - a.x) / 3;
    path +=
      `C${round(a.x + third)},${round(a.y + (tangents[index] ?? 0) * third)}` +
      ` ${round(b.x - third)},${round(b.y - (tangents[index + 1] ?? 0) * third)}` +
      ` ${round(b.x)},${round(b.y)}`;
  }
  return path;
}

/** The same curve closed down to a baseline, for a filled area under the line. */
export function smoothArea(points: readonly ChartPoint[], baseline: number): string {
  const first = points[0];
  const last = points.at(-1);
  if (!first || !last) return "";
  return `${smoothPath(points)}L${round(last.x)},${round(baseline)}L${round(first.x)},${round(baseline)}Z`;
}
