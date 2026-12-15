import { FINGERS, type Finger } from "@typinglab/shared";

/**
 * Hands that rest on the on-screen keyboard, drawn like a pencil sketch of real hands: one
 * joined silhouette per hand (palm, thumb and four fingers), resting with each fingertip on
 * its home key and the thumbs on the space bar.
 *
 * Every measure is in pixels of the keyboard as drawn (`u` is one key's width), so the hands
 * fit the board at any size. Each finger is drawn upright in its own frame, from its knuckle
 * (origin) to its tip (0, -length); its root carries on below the knuckle, inside the palm,
 * so the finger stays joined to the hand when it turns. A reach turns and stretches it
 * about the knuckle until the tip lands on the key, while the hand slides a little toward
 * it, as a real hand does.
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
  /** Width at the knuckle; the tip is narrower. */
  width: number;
  /** How far the finger carries on inside the palm, below the knuckle. */
  root: number;
}

export interface HandShape {
  side: "left" | "right";
  fingers: FingerShape[];
  thumb: FingerShape;
  /** The palm and wrist outline, as SVG path data. */
  palm: string;
  /** Faint lines in the palm (the back of the hand's tendons), as SVG path data. */
  lines: string[];
}

export interface BoardMeasure {
  /** One key's width. */
  u: number;
  /** Height of the drawing (the wrists run past the bottom). */
  height: number;
  /** Centres of the eight home keys. */
  home: Readonly<Record<Exclude<Finger, "thumb">, Point>>;
  /** Centre of the space bar. */
  space: Point;
}

/**
 * Per finger, pinky to index: width at the knuckle, length, and how far the knuckle sits
 * toward the middle of the hand (fingers fan out from a narrower palm).
 */
const BUILD: readonly { width: number; length: number; inward: number }[] = [
  { width: 0.64, length: 2.1, inward: 0.4 },
  { width: 0.72, length: 2.55, inward: 0.18 },
  { width: 0.76, length: 2.75, inward: 0.02 },
  { width: 0.76, length: 2.55, inward: -0.1 },
];

/**
 * The fingertip's pad covers the key: the end of the finger sits this far above the key's
 * centre (in keys), so the pad, not the very edge, is on the key.
 */
export const TIP_REACH = 0.3;
/** Below the knuckle, the finger carries on inside the palm this far (in keys). */
const ROOT = 0.75;

const angleOf = (from: Point, to: Point) =>
  (Math.atan2(to.x - from.x, from.y - to.y) * 180) / Math.PI;
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

function fingerShape(
  finger: Finger,
  tip: Point,
  base: Point,
  width: number,
  root: number,
): FingerShape {
  return {
    finger,
    base,
    tip,
    angle: angleOf(base, tip),
    length: distance(base, tip),
    width,
    root,
  };
}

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

function hand(side: "left" | "right", measure: BoardMeasure): HandShape {
  const { u, home, space, height } = measure;
  const dir = side === "left" ? 1 : -1; // toward the middle of the keyboard
  const order = side === "left" ? FINGERS.slice(0, 4) : FINGERS.slice(4).reverse(); // pinky → index
  const fingers = order.map((finger, index) => {
    const build = BUILD[index] ?? { width: 0.8, length: 2.4, inward: 0 };
    const tip = touchPoint(home[finger], u);
    const base = { x: tip.x + dir * build.inward * u, y: tip.y + build.length * u };
    return fingerShape(finger, tip, base, build.width * u, ROOT * u);
  });
  const [pinky, ring, middle, index] = fingers;
  if (!pinky || !ring || !middle || !index) throw new Error("A hand has four fingers");

  // The thumb lies on the space bar, toward this hand's side, coming out of the palm low on
  // its inner edge.
  const thumbTip = { x: space.x - dir * 1.0 * u, y: space.y - 0.1 * u };
  const thumbBase = { x: index.base.x - dir * 0.35 * u, y: index.base.y + 1.75 * u };
  const thumb = fingerShape("thumb", thumbTip, thumbBase, 0.86 * u, 1.0 * u);

  // The palm: over the knuckles (where the fingers join it, leaving webbing between them),
  // down the outer edge to the wrist, back up the inner edge past the thumb.
  const knuckleLine = (shape: FingerShape, lift: number) => ({
    x: shape.base.x,
    y: shape.base.y - lift * u,
  });
  const bottom = height + 0.8 * u;
  const centre = (pinky.base.x + index.base.x) / 2;
  const outline: Point[] = [
    { x: pinky.base.x - dir * pinky.width * 0.62, y: pinky.base.y + 0.05 * u },
    knuckleLine(pinky, 0.3),
    knuckleLine(ring, 0.36),
    knuckleLine(middle, 0.38),
    knuckleLine(index, 0.32),
    { x: index.base.x + dir * index.width * 0.6, y: index.base.y + 0.1 * u },
    { x: index.base.x + dir * 0.62 * u, y: index.base.y + 0.95 * u },
    { x: centre + dir * 1.05 * u, y: index.base.y + 2.1 * u },
    { x: centre + dir * 0.95 * u, y: bottom },
    { x: centre - dir * 1.25 * u, y: bottom },
    { x: pinky.base.x - dir * 0.42 * u, y: middle.base.y + 1.6 * u },
    { x: pinky.base.x - dir * 0.48 * u, y: pinky.base.y + 0.9 * u },
  ];
  const palm = smoothClosed(outline, 0.9);

  // Faint tendons from each knuckle toward the wrist, as on the back of a hand.
  const wrist = { x: centre - dir * 0.1 * u, y: middle.base.y + 2.6 * u };
  const lines = [ring, middle, index].map((shape) => {
    const start = { x: shape.base.x, y: shape.base.y + 0.35 * u };
    const end = { x: (shape.base.x + wrist.x * 2) / 3, y: wrist.y };
    return `M ${p(start)} Q ${p({ x: (start.x + end.x) / 2, y: start.y + 0.5 * u })} ${p(end)}`;
  });

  return { side, fingers, thumb, palm, lines };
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
 * A finger drawn upright, knuckle at (0, 0) and tip at (0, -length): a little narrower
 * toward a rounded tip, slightly fuller at the joints, and carrying on below the knuckle
 * into the palm. Also its joint creases and the line of the nail, as short sketch strokes.
 */
export function fingerOutline(shape: FingerShape): {
  fill: string;
  creases: string[];
  nail: string;
} {
  const half = shape.width / 2;
  const L = shape.length;
  const tipHalf = half * 0.8;
  const tipTop = -L + tipHalf;
  const root = shape.root;
  const side = (s: 1 | -1) => ({
    joint1: { x: s * half * 0.98, y: -L * 0.36 },
    joint2: { x: s * half * 0.9, y: -L * 0.66 },
  });
  const left = side(-1);
  const right = side(1);
  const fill = [
    `M ${f(-half * 1.06)} ${f(root)}`,
    `L ${f(-half)} 0`,
    `C ${f(-half * 1.02)} ${f(-L * 0.14)} ${f(left.joint1.x * 1.02)} ${f(left.joint1.y * 0.8)} ${p(left.joint1)}`,
    `C ${f(left.joint1.x * 0.97)} ${f(-L * 0.5)} ${f(left.joint2.x * 1.03)} ${f(-L * 0.56)} ${p(left.joint2)}`,
    `C ${f(left.joint2.x * 0.97)} ${f(-L * 0.78)} ${f(-tipHalf)} ${f(tipTop + half * 0.3)} ${f(-tipHalf)} ${f(tipTop)}`,
    `A ${f(tipHalf)} ${f(tipHalf * 1.05)} 0 0 1 ${f(tipHalf)} ${f(tipTop)}`,
    `C ${f(tipHalf)} ${f(tipTop + half * 0.3)} ${f(right.joint2.x * 0.97)} ${f(-L * 0.78)} ${p(right.joint2)}`,
    `C ${f(right.joint2.x * 1.03)} ${f(-L * 0.56)} ${f(right.joint1.x * 0.97)} ${f(-L * 0.5)} ${p(right.joint1)}`,
    `C ${f(right.joint1.x * 1.02)} ${f(right.joint1.y * 0.8)} ${f(half * 1.02)} ${f(-L * 0.14)} ${f(half)} 0`,
    `L ${f(half * 1.06)} ${f(root)}`,
    "Z",
  ].join(" ");
  const crease = (y: number, w: number) =>
    `M ${f(-w * 0.45)} ${f(y)} Q 0 ${f(y + w * 0.12)} ${f(w * 0.45)} ${f(y)}`;
  const creases = [crease(-L * 0.36, half), crease(-L * 0.66, half * 0.9)];
  const nailTop = tipTop - tipHalf * 0.55;
  const nail = `M ${f(-tipHalf * 0.55)} ${f(tipTop + tipHalf * 0.9)} C ${f(-tipHalf * 0.6)} ${f(nailTop)} ${f(tipHalf * 0.6)} ${f(nailTop)} ${f(tipHalf * 0.55)} ${f(tipTop + tipHalf * 0.9)}`;
  return { fill, creases, nail };
}
