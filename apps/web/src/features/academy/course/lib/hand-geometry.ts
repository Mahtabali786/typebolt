import { FINGERS, type Finger } from "@typinglab/shared";

/**
 * Hands that rest on the on-screen keyboard, drawn as flat silhouettes traced from a
 * reference drawing of two open hands: slender fingers spread from close-set knuckles, a
 * thumb stretched out sideways with a curved web of skin, and a rounded palm ending in a
 * flat base.
 *
 * The outline is kept in the reference's own pixels (`TEMPLATE`, the left hand; the right
 * hand is its mirror image). For a board it is placed by one similarity transform (turn,
 * scale and move, no distortion) that best fits its fingertips onto the home keys and its
 * thumb onto the space bar, so the shape stays exactly the reference's at every size.
 *
 * Each finger is a part of its own, drawn upright in its own frame from its knuckle
 * (origin) to its tip (0, -length); its root carries on below the knuckle, inside the
 * palm, so it stays joined to the hand when it turns. A reach turns and stretches it about
 * the knuckle until the tip lands on the key, while the hand slides a little toward it.
 */

export interface Point {
  x: number;
  y: number;
}

export interface FingerShape {
  finger: Finger;
  /** Knuckle: where the finger leaves the palm. */
  base: Point;
  /** Resting fingertip: the very end of the finger. */
  tip: Point;
  /** Degrees from straight up (clockwise positive). */
  angle: number;
  length: number;
  /** Width at the knuckle. */
  width: number;
  /** Width near the tip (the fingertip is a round end this wide). */
  tipWidth: number;
  /** How far the finger carries on inside the palm, below the knuckle. */
  root: number;
}

export interface HandShape {
  side: "left" | "right";
  fingers: FingerShape[];
  thumb: FingerShape;
  /** The palm outline (with the web of the thumb), as SVG path data. */
  palm: string;
}

export interface BoardMeasure {
  /** One key's width. */
  u: number;
  /** Height of the drawing (the palms run toward the bottom). */
  height: number;
  /** Centres of the eight home keys. */
  home: Readonly<Record<Exclude<Finger, "thumb">, Point>>;
  /** Centre of the space bar. */
  space: Point;
}

interface TemplatePart {
  tip: Point;
  base: Point;
  /** Widths at the knuckle and near the tip, in reference pixels. */
  width: number;
  tipWidth: number;
}

/**
 * The reference's left hand, measured from the drawing (pixels): each finger's tip and
 * knuckle on its centre line with its widths, little finger to index, then the thumb, and
 * the palm outline. The palm runs under each finger's knuckle and through the notch between
 * two fingers, so the fingers drawn over it join it without a seam.
 */
const TEMPLATE: { fingers: TemplatePart[]; thumb: TemplatePart; palm: Point[] } = {
  fingers: [
    { tip: { x: 102, y: 151 }, base: { x: 158, y: 222 }, width: 27, tipWidth: 20 },
    { tip: { x: 139, y: 92 }, base: { x: 193, y: 200 }, width: 30, tipWidth: 24 },
    { tip: { x: 206, y: 57 }, base: { x: 230, y: 192 }, width: 34, tipWidth: 25 },
    { tip: { x: 283, y: 62 }, base: { x: 273, y: 188 }, width: 33, tipWidth: 24 },
  ],
  thumb: { tip: { x: 391, y: 216 }, base: { x: 297, y: 264 }, width: 34, tipWidth: 27 },
  palm: [
    { x: 141, y: 224 },
    { x: 147, y: 234 },
    { x: 154, y: 245 },
    { x: 159, y: 257 },
    { x: 163, y: 270 },
    { x: 167, y: 284 },
    { x: 171, y: 298 },
    { x: 175, y: 312 },
    { x: 180, y: 326 },
    { x: 186, y: 339 },
    { x: 196, y: 351 },
    { x: 210, y: 360 },
    { x: 245, y: 364 },
    { x: 280, y: 360 },
    { x: 295, y: 351 },
    { x: 307, y: 340 },
    { x: 316, y: 328 },
    { x: 323, y: 316 },
    { x: 330, y: 304 },
    { x: 336, y: 292 },
    { x: 342, y: 280 },
    { x: 349, y: 268 },
    { x: 356, y: 258 },
    { x: 326, y: 252 },
    { x: 315, y: 247 },
    { x: 306, y: 241 },
    { x: 300, y: 232 },
    { x: 297, y: 222 },
    { x: 295, y: 210 },
    { x: 292, y: 198 },
    { x: 274, y: 194 },
    { x: 250, y: 184 },
    { x: 230, y: 198 },
    { x: 206, y: 190 },
    { x: 192, y: 206 },
    { x: 171, y: 213 },
    { x: 157, y: 228 },
  ],
};

/** Where the thumb rests: on the space bar, this far (in keys) to its hand's side. */
const THUMB_ON_SPACE = 0.6;
/**
 * After placing the traced hand, each resting fingertip moves this share of the way to the
 * centre of its key (the knuckles stay): mostly sideways, so every finger sits clearly on
 * its key, and a little up or down, so the fingers keep the reference's lengths.
 */
const SETTLE = { x: 0.6, y: 0.25 };
/** Below the knuckle, a finger carries on inside the palm this far (in keys). */
const ROOT = 0.6;

/**
 * The fingertip's pad covers the key: the end of the finger sits this far above the key's
 * centre (in keys) when it reaches for a key.
 */
export const TIP_REACH = 0.3;

const angleOf = (from: Point, to: Point) =>
  (Math.atan2(to.x - from.x, from.y - to.y) * 180) / Math.PI;
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

const f = (value: number) => value.toFixed(1);
const p = (point: Point) => `${f(point.x)} ${f(point.y)}`;

/**
 * A smooth closed curve through points (Catmull-Rom turned into cubic Béziers), so outlines
 * have no corners.
 */
export function smoothClosed(points: readonly Point[], tension = 1): string {
  const n = points.length;
  const at = (index: number) => points[((index % n) + n) % n] ?? { x: 0, y: 0 };
  const parts = [`M ${p(at(0))}`];
  for (let index = 0; index < n; index++) {
    const p0 = at(index - 1);
    const p1 = at(index);
    const p2 = at(index + 1);
    const p3 = at(index + 2);
    const c1 = { x: p1.x + ((p2.x - p0.x) / 6) * tension, y: p1.y + ((p2.y - p0.y) / 6) * tension };
    const c2 = { x: p2.x - ((p3.x - p1.x) / 6) * tension, y: p2.y - ((p3.y - p1.y) / 6) * tension };
    parts.push(`C ${p(c1)} ${p(c2)} ${p(p2)}`);
  }
  return `${parts.join(" ")} Z`;
}

/** A turn, scale and move: maps the reference's pixels onto the board. */
interface Placement {
  cos: number;
  sin: number;
  scale: number;
  from: Point;
  to: Point;
}

/**
 * The placement that best maps `source` points onto `target` points (least squares, same
 * shape: Procrustes without reflection).
 */
function fit(source: readonly Point[], target: readonly Point[]): Placement {
  const mean = (points: readonly Point[]) => ({
    x: points.reduce((sum, point) => sum + point.x, 0) / points.length,
    y: points.reduce((sum, point) => sum + point.y, 0) / points.length,
  });
  const from = mean(source);
  const to = mean(target);
  let a = 0;
  let b = 0;
  let norm = 0;
  source.forEach((point, index) => {
    const goal = target[index] ?? to;
    const x = point.x - from.x;
    const y = point.y - from.y;
    const X = goal.x - to.x;
    const Y = goal.y - to.y;
    a += x * X + y * Y;
    b += x * Y - y * X;
    norm += x * x + y * y;
  });
  const turn = Math.atan2(b, a);
  return {
    cos: Math.cos(turn),
    sin: Math.sin(turn),
    scale: norm === 0 ? 1 : Math.hypot(a, b) / norm,
    from,
    to,
  };
}

function place(placement: Placement, point: Point): Point {
  const x = point.x - placement.from.x;
  const y = point.y - placement.from.y;
  return {
    x: placement.to.x + placement.scale * (x * placement.cos - y * placement.sin),
    y: placement.to.y + placement.scale * (x * placement.sin + y * placement.cos),
  };
}

function hand(side: "left" | "right", measure: BoardMeasure): HandShape {
  const { u, home, space } = measure;
  const dir = side === "left" ? 1 : -1; // toward the middle of the keyboard
  const order = side === "left" ? FINGERS.slice(0, 4) : FINGERS.slice(4).reverse(); // pinky → index
  // The right hand is the left one mirrored.
  const mirror = (point: Point): Point => (side === "left" ? point : { x: -point.x, y: point.y });

  const thumbRest = { x: space.x - dir * THUMB_ON_SPACE * u, y: space.y };
  const placement = fit(
    [...TEMPLATE.fingers.map((part) => mirror(part.tip)), mirror(TEMPLATE.thumb.tip)],
    [...order.map((finger) => home[finger]), thumbRest],
  );
  const at = (point: Point) => place(placement, mirror(point));

  const part = (finger: Finger, template: TemplatePart, rest: Point): FingerShape => {
    const placed = at(template.tip);
    const tip = {
      x: placed.x + (rest.x - placed.x) * SETTLE.x,
      y: placed.y + (rest.y - placed.y) * SETTLE.y,
    };
    const base = at(template.base);
    return {
      finger,
      base,
      tip,
      angle: angleOf(base, tip),
      length: distance(base, tip),
      width: template.width * placement.scale,
      tipWidth: template.tipWidth * placement.scale,
      root: ROOT * u,
    };
  };
  const fingers = order.map((finger, index) =>
    part(finger, TEMPLATE.fingers[index] ?? TEMPLATE.thumb, home[finger]),
  );
  const thumb = part("thumb", TEMPLATE.thumb, thumbRest);
  const palm = smoothClosed(TEMPLATE.palm.map(at), 0.7);

  return { side, fingers, thumb, palm };
}

/** Both hands for a board. */
export function handShapes(measure: BoardMeasure): [HandShape, HandShape] {
  return [hand("left", measure), hand("right", measure)];
}

export interface FingerPose {
  /** Extra rotation about the knuckle, degrees. */
  rotate: number;
  /** Stretch along the finger. */
  scale: number;
}

/** Share of a reach the whole hand travels; the finger does the rest. */
export const HAND_SHARE = 0.28;
/** A press on the resting key: the finger dips this much. */
export const PRESS_SCALE = 0.95;

/** Where a fingertip ends when its pad is on a key with this centre. */
export function touchPoint(keyCentre: Point, u: number): Point {
  return { x: keyCentre.x, y: keyCentre.y - TIP_REACH * u };
}

/** How far the hand moves for a reach from the finger's resting tip to `target`. */
export function handShift(shape: FingerShape, target: Point): Point {
  return {
    x: (target.x - shape.tip.x) * HAND_SHARE,
    y: (target.y - shape.tip.y) * HAND_SHARE,
  };
}

/** The finger's turn and stretch so its tip lands on `target` once the hand has moved. */
export function fingerPose(shape: FingerShape, target: Point, shift: Point): FingerPose {
  const base = { x: shape.base.x + shift.x, y: shape.base.y + shift.y };
  if (distance(target, shape.tip) < 0.5) return { rotate: 0, scale: PRESS_SCALE };
  return {
    rotate: angleOf(base, target) - shape.angle,
    scale: distance(base, target) / shape.length,
  };
}

/** The tip after a pose (for tests and checks): knuckle + rotated, stretched finger. */
export function posedTip(shape: FingerShape, pose: FingerPose, shift: Point): Point {
  const radians = ((shape.angle + pose.rotate) * Math.PI) / 180;
  const length = shape.length * pose.scale;
  return {
    x: shape.base.x + shift.x + Math.sin(radians) * length,
    y: shape.base.y + shift.y - Math.cos(radians) * length,
  };
}

/**
 * A finger as in the reference: straight sides narrowing a little from the knuckle to a
 * round tip, upright with the knuckle at (0, 0) and the end of the tip at (0, -length),
 * carrying on below the knuckle into the palm.
 */
export function fingerOutline(shape: FingerShape): string {
  const base = shape.width / 2;
  const tip = shape.tipWidth / 2;
  const L = shape.length;
  return [
    `M ${f(-base)} ${f(shape.root)}`,
    `L ${f(-base)} 0`,
    `L ${f(-tip)} ${f(-L + tip)}`,
    `A ${f(tip)} ${f(tip)} 0 0 1 ${f(tip)} ${f(-L + tip)}`,
    `L ${f(base)} 0`,
    `L ${f(base)} ${f(shape.root)}`,
    "Z",
  ].join(" ");
}

/** A finger's surface details, upright in its own frame (see `fingerOutline`). */
export interface FingerDetails {
  /** The nail plate near the tip. */
  nail: string;
  /** The pale free edge at the end of the nail. */
  nailEdge: string;
  /** A short glossy streak along the nail. */
  nailShine: string;
  /** The joint lines: two on a finger, one on the thumb. */
  creases: string[];
}

/**
 * The nail and joint lines of a finger, sized from its widths so they fit every finger
 * and the thumb: the nail covers most of the fingertip's width, from a rounded base down
 * to the round end; the creases sit at the joints, a third and two thirds of the way up.
 */
export function fingerDetails(shape: FingerShape): FingerDetails {
  const thumb = shape.finger === "thumb";
  const L = shape.length;
  const r = shape.tipWidth / 2;
  const half = r * (thumb ? 0.62 : 0.66);
  const end = -L + r * 0.22;
  const base = end + r * (thumb ? 1.75 : 1.9);
  const nail = [
    `M ${f(-half)} ${f(base)}`,
    `C ${f(-half)} ${f(base + half * 0.45)} ${f(half)} ${f(base + half * 0.45)} ${f(half)} ${f(base)}`,
    `L ${f(half * 0.98)} ${f(end + half * 0.75)}`,
    `C ${f(half * 0.9)} ${f(end - half * 0.05)} ${f(-half * 0.9)} ${f(end - half * 0.05)} ${f(-half * 0.98)} ${f(end + half * 0.75)}`,
    "Z",
  ].join(" ");
  const edgeY = end + half * 0.55;
  const nailEdge = [
    `M ${f(-half * 0.96)} ${f(edgeY + half * 0.2)}`,
    `C ${f(-half * 0.9)} ${f(end - half * 0.05)} ${f(half * 0.9)} ${f(end - half * 0.05)} ${f(half * 0.96)} ${f(edgeY + half * 0.2)}`,
    `Q 0 ${f(edgeY - half * 0.15)} ${f(-half * 0.96)} ${f(edgeY + half * 0.2)}`,
    "Z",
  ].join(" ");
  const shineX = -half * 0.45;
  const nailShine = `M ${f(shineX)} ${f(base - half * 0.2)} L ${f(shineX * 0.9)} ${f(edgeY + half * 0.35)}`;
  const crease = (y: number, w: number) =>
    `M ${f(-w)} ${f(y)} Q 0 ${f(y + w * 0.22)} ${f(w)} ${f(y)}`;
  const middle = (shape.width + shape.tipWidth) / 4;
  const creases = thumb
    ? [crease(-L * 0.48, middle * 0.55)]
    : [crease(-L * 0.36, middle * 0.6), crease(-L * 0.67, middle * 0.52)];
  return { nail, nailEdge, nailShine, creases };
}
