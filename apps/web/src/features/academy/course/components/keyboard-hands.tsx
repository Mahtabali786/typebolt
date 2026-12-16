"use client";

import { FINGERS, fingerFor, HOME_KEY, type Finger, type KeyFinger } from "@typinglab/shared";
import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";

import { GridBoard } from "@/features/typing/components/grid-board";
import { cx } from "@/lib/cx";

import {
  fingerDetails,
  fingerOutline,
  fingerPose,
  handShapes,
  handShift,
  touchPoint,
  type BoardMeasure,
  type FingerShape,
  type HandShape,
  type Point,
} from "../lib/hand-geometry";
import { guidance } from "../lib/reach";

export interface WrongKey {
  /** The character typed by mistake. */
  char: string;
  /** Bumped on every mistake, so the same wrong key flashes again. */
  tick: number;
}

interface KeyboardHandsProps {
  /** The key to teach now (null: hands at rest). */
  char: string | null;
  wrong?: WrongKey | null;
  /** "Press E with your left middle finger…" under the keyboard. */
  caption?: boolean;
  /**
   * Teaching (true): the finger reaches for the key, presses and comes back, on a loop.
   * Practice (false): the finger moves onto the key and stays until the next one.
   */
  animate?: boolean;
  className?: string;
}

type Side = "left" | "right";

/** The board's id for a key (`data-key` on its element). */
function keyId(located: KeyFinger): string {
  return located.finger === "thumb" ? "space" : `${String(located.row)}:${String(located.column)}`;
}

/** A key's centre, relative to the stage. */
function centreOf(stage: HTMLElement, id: string): Point | null {
  const box = stage.getBoundingClientRect();
  const rect = stage.querySelector(`.kb-case [data-key="${id}"]`)?.getBoundingClientRect();
  return rect
    ? { x: rect.left + rect.width / 2 - box.left, y: rect.top + rect.height / 2 - box.top }
    : null;
}

type Measured = BoardMeasure & { width: number };

/** Measures the drawn keyboard: key size and the centres the hands rest on. */
function measure(stage: HTMLElement): Measured | null {
  const box = stage.getBoundingClientRect();
  const sample = stage.querySelector(`.kb-case [data-key="2:0"]`)?.getBoundingClientRect();
  const space = centreOf(stage, "space");
  if (!sample || !space || box.width === 0) return null;
  const home = {} as Record<Exclude<Finger, "thumb">, Point>;
  for (const finger of FINGERS) {
    const key = fingerFor(HOME_KEY[finger]);
    const point = key ? centreOf(stage, keyId(key)) : null;
    if (!point) return null;
    home[finger] = point;
  }
  return { u: sample.width, width: box.width, height: box.height, home, space };
}

const f = (value: number) => value.toFixed(1);

type Layer = "skin" | "detail";

/** Share of a reach the neighbouring fingers follow. */
const FOLLOW = 0.22;
/**
 * One teaching loop (ms): reach out, press, lift, come back, then rest until the next
 * loop. The moves themselves are transitions (academy.css), timed to fit these steps.
 */
const REACH_CYCLE = { out: 120, press: 720, lift: 860, back: 1350, length: 2200 } as const;

/** One finger in one layer, placed at its knuckle; `.ac-move` is what reaches. */
function FingerDrawing({ shape, id, layer }: { shape: FingerShape; id: string; layer: Layer }) {
  const details = layer === "detail" ? fingerDetails(shape) : null;
  return (
    <g
      transform={`translate(${f(shape.base.x)} ${f(shape.base.y)}) rotate(${shape.angle.toFixed(2)})`}
    >
      <g className="ac-move" data-finger={id}>
        {details ? (
          <>
            {details.creases.map((d) => (
              <path key={d} className="ac-crease" d={d} />
            ))}
            <path className="ac-nail" d={details.nail} />
            <path className="ac-nail-edge" d={details.nailEdge} />
            <path className="ac-nail-shine" d={details.nailShine} />
            {/* Where the fingertip ends (for checks; not drawn). */}
            <circle className="ac-tip" cx="0" cy={f(-shape.length)} r="0.5" />
          </>
        ) : (
          <path className="ac-skin" d={fingerOutline(shape)} />
        )}
      </g>
    </g>
  );
}

/**
 * A hand in the reference's shape, drawn in two layers: the skin (fingers and thumb, then
 * the palm over their roots, lit as one rounded surface), then the nails and joint lines.
 * The whole hand is see-through as one piece (academy.css), so parts that overlap never
 * show a seam.
 */
function HandDrawing({ shape }: { shape: HandShape }) {
  const parts = (layer: Layer) => (
    <>
      <FingerDrawing shape={shape.thumb} id={`thumb-${shape.side}`} layer={layer} />
      {shape.fingers.map((finger) => (
        <FingerDrawing key={finger.finger} shape={finger} id={finger.finger} layer={layer} />
      ))}
    </>
  );
  return (
    <g className="ac-hand" data-hand={shape.side}>
      <g className="ac-body">
        {parts("skin")}
        <path className="ac-skin ac-palm" d={shape.palm} />
      </g>
      <g className="ac-detail">{parts("detail")}</g>
    </g>
  );
}

/**
 * The skin's colours and light (academy.css gives the tones). Each finger is rounded across
 * its width by a gradient, the back of the hand is lit from the top left, and a lighting
 * filter turns the joined silhouette into a rounded surface: it blurs the outline into a
 * height map and lights it, with a soft sheen. Sizes follow the key size `u`, so the hands
 * look the same at every board size.
 */
function SkinShading({ u }: { u: number }) {
  const relief = (u * 0.16).toFixed(2);
  const light = <feDistantLight azimuth="225" elevation="52" />;
  return (
    <defs>
      <linearGradient id="ac-finger-skin" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" className="ac-stop-shade" />
        <stop offset="0.3" className="ac-stop-mid" />
        <stop offset="0.5" className="ac-stop-hi" />
        <stop offset="0.75" className="ac-stop-mid" />
        <stop offset="1" className="ac-stop-shade" />
      </linearGradient>
      <radialGradient id="ac-palm-skin" cx="0.42" cy="0.3" r="0.8">
        <stop offset="0" className="ac-stop-hi" />
        <stop offset="0.5" className="ac-stop-mid" />
        <stop offset="1" className="ac-stop-shade" />
      </radialGradient>
      <linearGradient id="ac-nail-gloss" x1="0" y1="1" x2="0" y2="0">
        <stop offset="0" className="ac-stop-nail-base" />
        <stop offset="1" className="ac-stop-nail" />
      </linearGradient>
      <filter
        id="ac-flesh"
        x="-5%"
        y="-5%"
        width="110%"
        height="110%"
        colorInterpolationFilters="sRGB"
      >
        <feGaussianBlur in="SourceAlpha" stdDeviation={(u * 0.12).toFixed(2)} result="height" />
        <feDiffuseLighting
          in="height"
          surfaceScale={relief}
          diffuseConstant="1.27"
          lightingColor="#ffffff"
          result="diffuse"
        >
          {light}
        </feDiffuseLighting>
        <feComposite
          in="SourceGraphic"
          in2="diffuse"
          operator="arithmetic"
          k1="1"
          result="shaded"
        />
        <feSpecularLighting
          in="height"
          surfaceScale={relief}
          specularConstant="0.4"
          specularExponent="16"
          lightingColor="#fff4ec"
          result="sheen"
        >
          {light}
        </feSpecularLighting>
        <feComposite in="sheen" in2="SourceAlpha" operator="in" result="sheenIn" />
        <feComposite in="shaded" in2="sheenIn" operator="arithmetic" k2="1" k3="0.45" />
      </filter>
    </defs>
  );
}

interface Move {
  /** `data-finger` of the finger that moves. */
  id: string;
  side: Side;
  shape: FingerShape;
  target: Point;
  /** The finger that types (the hand follows it) or the pinky holding Shift. */
  role: "active" | "shift";
}

/** The fingers that move for a character, and where their tips go. */
function movesFor(
  char: string,
  located: KeyFinger,
  hands: readonly HandShape[],
  stage: HTMLElement,
  u: number,
) {
  const hand = (side: Side) => hands.find((item) => item.side === side);
  const moves: Move[] = [];
  if (located.finger === "thumb") {
    // Space: both thumbs rest on it; the left one presses where it rests.
    const thumb = hand("left")?.thumb;
    if (thumb)
      moves.push({
        id: "thumb-left",
        side: "left",
        shape: thumb,
        target: thumb.tip,
        role: "active",
      });
  } else {
    const side = located.hand ?? "left";
    const shape = hand(side)?.fingers.find((item) => item.finger === located.finger);
    const centre = centreOf(stage, keyId(located));
    if (shape && centre) {
      // On its own home key the finger presses where it rests; elsewhere it reaches.
      const atHome = HOME_KEY[located.finger] === char.toLowerCase();
      const target = atHome ? shape.tip : touchPoint(centre, u);
      moves.push({ id: shape.finger, side, shape, target, role: "active" });
    }
  }
  if (located.shiftSide) {
    const side = located.shiftSide;
    const pinky = hand(side)?.fingers[0];
    const centre = centreOf(stage, `shift-${side}`);
    if (pinky && centre) {
      // The pinky holds Shift near the end closest to it.
      const x = centre.x + (side === "left" ? 0.3 : -0.3) * u;
      moves.push({
        id: pinky.finger,
        side,
        shape: pinky,
        target: touchPoint({ x, y: centre.y }, u),
        role: "shift",
      });
    }
  }
  return moves;
}

/**
 * The academy's teaching stage: the keyboard with both hands resting on the home row. For
 * each key the right finger reaches out and touches it (the hand follows a little) while
 * the key lights up; for a capital the other hand's pinky holds Shift. The hands are drawn
 * once per board size: a new key changes a few style values, so typing never waits on them.
 */
export const KeyboardHands = memo(function KeyboardHands({
  char,
  wrong = null,
  caption = true,
  animate = true,
  className,
}: KeyboardHandsProps) {
  const stage = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [board, setBoard] = useState<Measured | null>(null);

  // Measure the keyboard now and whenever it changes size (rotation, window, fonts).
  useLayoutEffect(() => {
    const element = stage.current;
    if (!element) return;
    const update = () => {
      const next = measure(element);
      setBoard((previous) =>
        previous &&
        next &&
        Math.abs(previous.width - next.width) < 0.5 &&
        Math.abs(previous.height - next.height) < 0.5 &&
        Math.abs(previous.u - next.u) < 0.1
          ? previous
          : next,
      );
    };
    update();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, []);

  const [hands, setHands] = useState<{ board: Measured; shapes: HandShape[] } | null>(null);
  if (board && hands?.board !== board) setHands({ board, shapes: handShapes(board) });
  const shapes = hands?.shapes ?? null;

  // Pose the hands for the key, on the drawing's elements (no re-render). Only style values
  // change, so every move is a transition from wherever the finger is now: from one key
  // straight to the next, or back to rest, never with a jump.
  useLayoutEffect(() => {
    const root = svg.current;
    const element = stage.current;
    if (!root || !element || !board || !shapes) return;
    const posed = new Set<Element>();
    root.dataset.pose = animate ? "loop" : "hold";
    const located = char === null ? null : fingerFor(char);
    const moves = located && char !== null ? movesFor(char, located, shapes, element, board.u) : [];

    const pose = (node: Element, rotate: number, scale: number, role: string) => {
      if (!(node instanceof SVGElement)) return;
      node.style.setProperty("--rot", `${rotate.toFixed(2)}deg`);
      node.style.setProperty("--sy", scale.toFixed(3));
      // One role per finger (a finger that typed may now only follow, or the reverse).
      for (const other of ["data-active", "data-shift", "data-follow"]) {
        if (other !== role) node.removeAttribute(other);
      }
      node.setAttribute(role, "");
      posed.add(node);
    };

    for (const move of moves) {
      const shift = move.role === "active" ? handShift(move.shape, move.target) : { x: 0, y: 0 };
      const { rotate, scale } = fingerPose(move.shape, move.target, shift);
      const hand = root.querySelector<SVGGElement>(`[data-hand="${move.side}"]`);
      if (!hand) continue;
      // The finger is drawn in two layers (skin, details); both move.
      for (const part of root.querySelectorAll(`[data-finger="${move.id}"]`)) {
        pose(part, rotate, scale, move.role === "active" ? "data-active" : "data-shift");
      }
      if (move.role !== "active") continue;
      hand.style.setProperty("--hx", `${shift.x.toFixed(1)}px`);
      hand.style.setProperty("--hy", `${shift.y.toFixed(1)}px`);
      hand.setAttribute("data-active", "");
      posed.add(hand);
      // Its neighbours go along a little, as tendons and skin tie real fingers together.
      const fingers = shapes.find((item) => item.side === move.side)?.fingers ?? [];
      const at = fingers.findIndex((item) => item.finger === move.shape.finger);
      if (at < 0) continue;
      for (const neighbour of [fingers[at - 1], fingers[at + 1]]) {
        if (!neighbour || moves.some((other) => other.id === neighbour.finger)) continue;
        for (const part of root.querySelectorAll(`[data-finger="${neighbour.finger}"]`)) {
          pose(part, rotate * FOLLOW, 1 + (scale - 1) * FOLLOW * 0.6, "data-follow");
        }
      }
    }

    // Everything else goes back to rest.
    for (const node of root.querySelectorAll("[data-active], [data-shift], [data-follow]")) {
      if (posed.has(node)) continue;
      node.removeAttribute("data-active");
      node.removeAttribute("data-shift");
      node.removeAttribute("data-follow");
    }
  }, [char, board, shapes, animate]);

  // Teaching: the finger reaches out, presses the key, comes back and rests, on a loop.
  // Each step only sets `data-reach`, so the moves between them are smooth transitions.
  useEffect(() => {
    const root = svg.current;
    if (!root) return;
    if (!animate || char === null) {
      delete root.dataset.reach;
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      root.dataset.reach = "out";
      return;
    }
    const timers: number[] = [];
    const step = (at: number, reach: string | null) => {
      timers.push(
        window.setTimeout(() => {
          if (reach) root.dataset.reach = reach;
          else delete root.dataset.reach;
        }, at),
      );
    };
    const cycle = () => {
      step(REACH_CYCLE.out, "out");
      step(REACH_CYCLE.press, "press");
      step(REACH_CYCLE.lift, "out");
      step(REACH_CYCLE.back, null);
    };
    // Start a new key from where the hand is: reach out at once if it is resting.
    cycle();
    const loop = window.setInterval(cycle, REACH_CYCLE.length);
    return () => {
      window.clearInterval(loop);
      for (const timer of timers) window.clearTimeout(timer);
    };
  }, [animate, char, board]);

  // A wrong key flashes red on the board, and the right finger nudges.
  const wrongTick = wrong?.tick ?? 0;
  const wrongChar = wrong?.char ?? null;
  useEffect(() => {
    if (!wrongTick || wrongChar === null) return;
    const typed = fingerFor(wrongChar);
    const key = typed
      ? stage.current?.querySelector<HTMLElement>(`.kb-case [data-key="${keyId(typed)}"]`)
      : null;
    const fingers = [
      ...(svg.current?.querySelectorAll<SVGGElement>(".ac-move[data-active]") ?? []),
    ];
    for (const finger of fingers) finger.setAttribute("data-wrong", "");
    if (key) key.dataset.wrong = "";
    const clear = () => {
      for (const finger of fingers) finger.removeAttribute("data-wrong");
      if (key) delete key.dataset.wrong;
    };
    const timer = setTimeout(clear, 450);
    return () => {
      clearTimeout(timer);
      clear();
    };
  }, [wrongTick, wrongChar]);

  const text = char === null ? null : guidance(char);

  return (
    <div className={cx("flex flex-col items-center gap-3", className)}>
      <div ref={stage} className="ac-board relative max-w-full">
        <GridBoard mode="MINIMAL" layout="qwerty-us" nextChar={char} fingerColors size="large" />
        {/* Room under the keyboard for the palms and wrists. */}
        <div
          className="h-[calc(var(--u)*3)] [--u:1.18rem] min-[400px]:[--u:1.38rem] sm:[--u:2.15rem] lg:[--u:2.6rem]"
          aria-hidden="true"
        />
        {board && shapes && (
          <svg
            ref={svg}
            className="ac-hands"
            viewBox={`0 0 ${board.width.toFixed(1)} ${board.height.toFixed(1)}`}
            aria-hidden="true"
          >
            <SkinShading u={board.u} />
            {shapes.map((hand) => (
              <HandDrawing key={hand.side} shape={hand} />
            ))}
          </svg>
        )}
      </div>
      {caption && (
        <p className="min-h-5 text-center text-sm text-fg-muted" aria-live="polite">
          {text}
        </p>
      )}
    </div>
  );
});
