"use client";

import { FINGERS, fingerFor, HOME_KEY, type Finger, type KeyFinger } from "@typinglab/shared";
import { memo, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";

import { FINGER_TINT, GridBoard } from "@/features/typing/components/grid-board";
import { cx } from "@/lib/cx";

import {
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

type Layer = "outline" | "fill" | "detail";

/** One finger in one layer, placed at its knuckle; `.ac-move` is what reaches. */
function FingerDrawing({ shape, id, layer }: { shape: FingerShape; id: string; layer: Layer }) {
  const { fill, creases, nail } = fingerOutline(shape);
  return (
    <g
      transform={`translate(${f(shape.base.x)} ${f(shape.base.y)}) rotate(${shape.angle.toFixed(2)})`}
    >
      <g
        className="ac-move"
        data-finger={id}
        style={{ "--tint": FINGER_TINT[shape.finger] } as CSSProperties}
      >
        {layer === "detail" ? (
          <>
            {creases.map((d) => (
              <path key={d} className="ac-crease" d={d} />
            ))}
            <path className="ac-nail" d={nail} />
            {/* Where the fingertip ends (for checks; not drawn). */}
            <circle className="ac-tip" cx="0" cy={f(-shape.length)} r="0.5" />
          </>
        ) : (
          <path className={layer === "outline" ? "ac-edge" : "ac-skin"} d={fill} />
        )}
      </g>
    </g>
  );
}

/**
 * A hand as one sketch: every part is drawn twice, first with a thick outline, then filled
 * on top, so only the outer edge of the joined silhouette shows (no seams where fingers meet
 * the palm), then the creases and nails.
 */
function HandDrawing({ shape }: { shape: HandShape }) {
  // In the skin layer the palm goes over the fingers' roots, so a lit finger is lit only
  // from the knuckle up, as if it came out of the hand.
  const parts = (layer: Layer) => (
    <>
      {layer === "outline" && <path className="ac-edge" d={shape.palm} />}
      {layer === "detail" && shape.lines.map((d) => <path key={d} className="ac-tendon" d={d} />)}
      <FingerDrawing shape={shape.thumb} id={`thumb-${shape.side}`} layer={layer} />
      {shape.fingers.map((finger) => (
        <FingerDrawing key={finger.finger} shape={finger} id={finger.finger} layer={layer} />
      ))}
      {layer === "fill" && <path className="ac-skin ac-palm" d={shape.palm} />}
    </>
  );
  return (
    <g className="ac-hand" data-hand={shape.side}>
      <g className="ac-outline">{parts("outline")}</g>
      <g className="ac-fill">{parts("fill")}</g>
      <g className="ac-detail">{parts("detail")}</g>
    </g>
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
function movesFor(located: KeyFinger, hands: readonly HandShape[], stage: HTMLElement, u: number) {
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
      moves.push({ id: shape.finger, side, shape, target: touchPoint(centre, u), role: "active" });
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

  // Pose the hands for the key, on the drawing's elements (no re-render).
  useLayoutEffect(() => {
    const root = svg.current;
    const element = stage.current;
    if (!root || !element || !board || !shapes) return;
    for (const node of root.querySelectorAll<SVGGElement>("[data-active], [data-shift]")) {
      node.removeAttribute("data-active");
      node.removeAttribute("data-shift");
    }
    root.dataset.pose = animate ? "loop" : "hold";
    const located = char === null ? null : fingerFor(char);
    if (!located) return;

    for (const move of movesFor(located, shapes, element, board.u)) {
      const shift = move.role === "active" ? handShift(move.shape, move.target) : { x: 0, y: 0 };
      const pose = fingerPose(move.shape, move.target, shift);
      const hand = root.querySelector<SVGGElement>(`[data-hand="${move.side}"]`);
      // The finger is drawn in three layers (outline, skin, details); all of them move.
      const parts = root.querySelectorAll<SVGGElement>(`[data-finger="${move.id}"]`);
      if (!hand || parts.length === 0) continue;
      if (move.role === "active") {
        hand.style.setProperty("--hx", `${shift.x.toFixed(1)}px`);
        hand.style.setProperty("--hy", `${shift.y.toFixed(1)}px`);
        hand.setAttribute("data-active", "");
      }
      for (const finger of parts) {
        finger.style.setProperty("--rot", `${pose.rotate.toFixed(2)}deg`);
        finger.style.setProperty("--sy", pose.scale.toFixed(3));
      }
      // Reading layout restarts the reach from home for each new key.
      void root.getBoundingClientRect();
      for (const finger of parts) {
        finger.setAttribute(move.role === "active" ? "data-active" : "data-shift", "");
      }
    }
  }, [char, board, shapes, animate]);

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
