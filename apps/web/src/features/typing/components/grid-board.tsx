import type { BoardMode, KeyboardLayout, KeyStat, TypingDisplay } from "@typinglab/shared";
import { gsap } from "gsap";
import { memo, useLayoutEffect, useRef, type CSSProperties } from "react";

import { cx } from "@/lib/cx";

import { KeyPress } from "./key-press";
import {
  fingerAt,
  FINGERS,
  fingerName,
  HOME_KEYS,
  LAYOUT_ROWS,
  locateKey,
  NUMPAD_KEYS,
  shiftSide,
  type Finger,
  type KeyLocation,
} from "../lib/keyboard-layouts";

/**
 * Whether the on-screen keys go down with the real ones: with motion on (`moving`) and the
 * setting not off. (Drawn hands were removed: they cost every keystroke a full repaint.)
 */
export function keyPressOf(display: Pick<TypingDisplay, "handAnimation">, moving: boolean) {
  return moving && display.handAnimation !== "off";
}

const FINGER_LABEL = ["pinky", "ring", "middle", "index", "index", "middle", "ring", "pinky"];

/**
 * Soft tints per finger (finger colours option), the same on every theme: dark labels on
 * pastel keys, mixed into the theme's surface so they sit well on dark themes too.
 */
const FINGER_TINT: Record<Finger, string> = {
  "left-pinky": "#f4c0d1",
  "left-ring": "#f5c4b3",
  "left-middle": "#fac775",
  "left-index": "#c0dd97",
  "right-index": "#9fe1cb",
  "right-middle": "#b5d4f4",
  "right-ring": "#cecbf6",
  "right-pinky": "#f4c0d1",
  thumb: "#d3d1c7",
};

function fingerStyle(finger: Finger): CSSProperties {
  return {
    background: `color-mix(in srgb, ${FINGER_TINT[finger]} 78%, var(--tl-surface))`,
    color: "#2c2c2a",
  };
}

/** How the next key moves: lifted and a little larger (GSAP), springy or calm. */
export interface BoardMotion {
  y: number;
  scale: number;
  duration: number;
  ease: string;
}

interface KeyHeat {
  rate: number;
  presses: number;
  latency: number;
}

/** Combines stats for every character a physical key produces (e.g. "r" and "R"). */
function heatByKey(stats: Record<string, KeyStat>, layout: KeyboardLayout): Map<string, KeyHeat> {
  const totals = new Map<string, { presses: number; errors: number; latency: number }>();
  for (const [char, stat] of Object.entries(stats)) {
    const location = locateKey(char, layout);
    if (!location) continue;
    const id = `${String(location.row)}:${String(location.column)}`;
    const total = totals.get(id) ?? { presses: 0, errors: 0, latency: 0 };
    total.presses += stat.presses;
    total.errors += stat.errors;
    total.latency += stat.totalLatencyMs;
    totals.set(id, total);
  }
  return new Map(
    [...totals].map(([id, total]) => [
      id,
      {
        rate: total.errors / total.presses,
        presses: total.presses,
        latency: total.latency / total.presses,
      },
    ]),
  );
}

function HeatDot({ heat }: { heat: KeyHeat | undefined }) {
  if (!heat || heat.rate === 0) return null;
  // 4 px at the first error, growing to 18 px at a 25% error rate.
  const size = 4 + Math.min(1, heat.rate / 0.25) * 14;
  return (
    <span
      aria-hidden="true"
      className={cx("absolute rounded-full", heat.rate >= 0.08 ? "bg-error" : "bg-fg-subtle")}
      style={{ width: size, height: size, right: 4, bottom: 4 }}
    />
  );
}

export interface GridBoardProps {
  mode: BoardMode;
  layout: KeyboardLayout;
  /** Next expected character (guide and minimal modes). */
  nextChar?: string | null | undefined;
  /** Per-character statistics (heat mode). */
  keyStats?: Record<string, KeyStat> | undefined;
  numpad?: boolean;
  /** Tint each key by the finger that presses it. */
  fingerColors?: boolean;
  /** Lift the next key (null or absent: no animation). */
  motion?: BoardMotion | null;
  /** The on-screen keys go down with the real ones. */
  keyPress?: boolean;
  className?: string;
}

/**
 * The Grid Board: an on-screen keyboard that guides the next key, or maps where errors
 * happen. Purely presentational; it receives the next character and statistics as props.
 */
/**
 * Memoised: the test re-renders every timer tick, and the keyboard only needs to when the
 * next key, the mode or the look changes.
 */
export const GridBoard = memo(function GridBoard({
  mode,
  layout,
  nextChar,
  keyStats,
  numpad = false,
  fingerColors = false,
  motion = null,
  keyPress = false,
  className,
}: GridBoardProps) {
  const board = useRef<HTMLDivElement>(null);
  const lifted = useRef<Element | null>(null);

  const target: KeyLocation | null =
    mode !== "OFF" && !numpad && nextChar ? locateKey(nextChar, layout) : null;
  const showTarget = mode !== "HEAT" && target !== null;
  const shiftKey = showTarget && target.shift ? shiftSide(target.finger) : null;
  // The keys to light, as ids: changed on the board's elements directly, so a keystroke
  // re-renders none of the ~60 keycaps (they're drawn once, below, and kept).
  const targetIds = showTarget
    ? [target.row === 4 ? "space" : `${String(target.row)}:${String(target.column)}`]
        .concat(shiftKey ? [`shift-${shiftKey}`] : [])
        .join(" ")
    : "";
  useLayoutEffect(() => {
    const element = board.current;
    if (!element) return;
    const wanted = new Set(targetIds ? targetIds.split(" ") : []);
    for (const key of element.querySelectorAll<HTMLElement>("[data-target]")) {
      if (!wanted.has(key.dataset.key ?? "")) delete key.dataset.target;
    }
    for (const id of wanted) {
      const key = element.querySelector<HTMLElement>(`[data-key="${id}"]`);
      if (key) key.dataset.target = "";
    }
    // Also when the keys are drawn anew (another layout, mode or colouring).
  }, [targetIds, layout, mode, numpad, fingerColors]);

  // The next key rises a touch; the one before settles back.
  useLayoutEffect(() => {
    const next = board.current?.querySelector("[data-target]") ?? null;
    if (next === lifted.current) return;
    const previous = lifted.current;
    lifted.current = next;
    if (!motion) return;
    if (previous?.isConnected) {
      gsap.to(previous, {
        y: 0,
        scale: 1,
        duration: motion.duration,
        ease: motion.ease,
        overwrite: true,
      });
    }
    if (next) {
      // A real key doesn't jump out of the board: the next one rises only slightly.
      gsap.to(next, {
        y: motion.y * 0.4,
        scale: 1,
        duration: motion.duration,
        ease: motion.ease,
        overwrite: true,
      });
    }
  });

  if (mode === "OFF") return null;
  if (numpad) return <NumpadBoard mode={mode} nextChar={nextChar ?? null} className={className} />;

  const heat = mode === "HEAT" && keyStats ? heatByKey(keyStats, layout) : null;
  const pressing = keyPress && mode !== "HEAT";
  const tintable = fingerColors && mode !== "HEAT";

  return (
    <div
      className={cx(
        "flex flex-col items-center gap-3 [--u:1.6rem] sm:[--u:2.05rem] lg:[--u:2.3rem]",
        className,
      )}
    >
      <div
        role="img"
        aria-label={
          mode === "HEAT"
            ? "Keyboard heatmap: larger dots mark keys with more errors"
            : target
              ? `Next key ${nextChar === " " ? "space" : (nextChar ?? "")}, ${fingerName(target.finger)} finger`
              : "Keyboard"
        }
        ref={board}
        className="kb-case relative"
      >
        <KeyPlate layout={layout} heat={heat} tintable={tintable} />
        {pressing && <KeyPress board={board} layout={layout} />}
      </div>

      {mode === "GUIDE" && (
        <>
          <div className="flex gap-1" aria-hidden="true">
            {FINGERS.map((finger: Finger, index) => (
              <span
                key={finger}
                className={cx(
                  "rounded-md px-2 py-0.5 text-[11px]",
                  index === 4 && "ms-2",
                  target?.finger === finger
                    ? "bg-accent-soft font-medium text-accent"
                    : !fingerColors && "bg-surface-muted text-fg-muted",
                )}
                style={fingerColors && target?.finger !== finger ? fingerStyle(finger) : undefined}
              >
                {FINGER_LABEL[index]}
              </span>
            ))}
          </div>
          <p className="h-5 text-sm text-fg-muted" aria-live="polite">
            {target && nextChar ? (
              <>
                Next:{" "}
                <span className="font-mono font-semibold text-fg">
                  {nextChar === " " ? "space" : nextChar}
                </span>{" "}
                with your {fingerName(target.finger)}
                {target.finger === "thumb" ? "" : " finger"}
                {target.shift && ` and ${shiftSide(target.finger)} Shift`}
              </>
            ) : null}
          </p>
        </>
      )}
    </div>
  );
});

/**
 * One keycap: a sculpted cap on its own shadow (`.kb-key` in appearance.css). Widths are in
 * keyboard units (1u is a letter key). The legend sits on the cap's top surface. Memoised:
 * a keystroke re-renders only the keys whose state changes (the old and new target).
 */
const Keycap = memo(function Keycap({
  id,
  width = 1,
  mod = false,
  target = false,
  tint = null,
  homing = false,
  title,
  heat,
  children,
}: {
  id: string;
  width?: number;
  mod?: boolean;
  target?: boolean;
  tint?: Finger | null;
  homing?: boolean;
  title?: string | undefined;
  heat?: KeyHeat | undefined;
  /** The legend: plain text, so memoisation holds. */
  children: string;
}) {
  return (
    <span
      data-key={id}
      data-target={target ? "" : undefined}
      data-mod={mod ? "" : undefined}
      title={title}
      className="kb-key"
      style={
        {
          "--w": width,
          ...(tint && { "--tint": FINGER_TINT[tint] }),
        } as CSSProperties
      }
    >
      <span className={cx("kb-legend", homing && "kb-homing")}>
        {children}
        <HeatDot heat={heat} />
      </span>
    </span>
  );
});

function NumpadBoard({
  mode,
  nextChar,
  className,
}: {
  mode: BoardMode;
  nextChar: string | null;
  className?: string | undefined;
}) {
  const target = mode === "HEAT" ? undefined : NUMPAD_KEYS.find((key) => key.char === nextChar);
  return (
    <div className={cx("flex flex-col items-center gap-3 [--key:2.5rem]", className)}>
      <div
        role="img"
        aria-label={target ? `Next key ${target.label} on the numeric keypad` : "Numeric keypad"}
        className="grid grid-cols-4 grid-rows-5 gap-1.5 rounded-xl border border-border bg-surface p-2.5"
      >
        {NUMPAD_KEYS.map((key) => (
          <span
            key={key.label}
            className={cx(
              "flex min-h-(--key) min-w-(--key) items-center justify-center rounded-md font-mono text-xs",
              key === target ? "bg-accent text-accent-fg" : "bg-surface-muted text-fg-muted",
              key.label === "5" && "underline decoration-2 underline-offset-4",
            )}
            style={{
              gridColumn: `${String(key.column)} / span ${String(key.columnSpan ?? 1)}`,
              gridRow: `${String(key.row)} / span ${String(key.rowSpan ?? 1)}`,
            }}
          >
            {key.label}
          </span>
        ))}
      </div>
      {mode === "GUIDE" && (
        <p className="h-5 text-sm text-fg-muted" aria-live="polite">
          {target && (
            <>
              Next: <span className="font-mono font-semibold text-fg">{target.label}</span> with
              your {fingerName(target.finger)}
              {target.finger === "thumb" ? "" : " finger"}
            </>
          )}
        </p>
      )}
    </div>
  );
}

/**
 * The keys themselves, drawn once per layout (and heatmap): the next-key highlight is set on
 * their elements directly, so typing never re-renders them.
 */
const KeyPlate = memo(function KeyPlate({
  layout,
  heat,
  tintable,
}: {
  layout: KeyboardLayout;
  heat: Map<string, KeyHeat> | null;
  tintable: boolean;
}) {
  const rows = LAYOUT_ROWS[layout].base;
  const charKey = (char: string, rowIndex: number, column: number, width = 1) => {
    const isHome = HOME_KEYS.some((key) => key.row === rowIndex && key.column === column);
    const keyHeat = heat?.get(`${String(rowIndex)}:${String(column)}`);
    return (
      <Keycap
        key={`${char}-${String(column)}`}
        id={`${String(rowIndex)}:${String(column)}`}
        width={width}
        tint={tintable ? fingerAt({ row: rowIndex, column }) : null}
        homing={isHome}
        title={
          keyHeat
            ? `${char}: ${(keyHeat.rate * 100).toFixed(1)}% errors · ${String(Math.round(keyHeat.latency))} ms`
            : undefined
        }
        heat={keyHeat}
      >
        {char}
      </Keycap>
    );
  };

  return (
    <div className="kb-plate">
      {/* Number row and Backspace */}
      <div className="kb-row">
        {Array.from(rows[0]).map((char, column) => charKey(char, 0, column))}
        <Keycap id="backspace" width={2} mod>
          backspace
        </Keycap>
      </div>
      {/* Tab and the top row; its last key (backslash) is a wide one */}
      <div className="kb-row">
        <Keycap id="tab" width={1.5} mod>
          tab
        </Keycap>
        {Array.from(rows[1]).map((char, column, all) =>
          charKey(char, 1, column, column === all.length - 1 ? 1.5 : 1),
        )}
      </div>
      {/* Caps Lock, the home row and Enter */}
      <div className="kb-row">
        <Keycap id="caps" width={1.75} mod>
          caps lock
        </Keycap>
        {Array.from(rows[2]).map((char, column) => charKey(char, 2, column))}
        <Keycap id="enter" width={2.25} mod>
          enter
        </Keycap>
      </div>
      {/* The Shifts around the bottom row */}
      <div className="kb-row">
        <Keycap id="shift-left" width={2.25} mod>
          shift
        </Keycap>
        {Array.from(rows[3]).map((char, column) => charKey(char, 3, column))}
        <Keycap id="shift-right" width={2.75} mod>
          shift
        </Keycap>
      </div>
      {/* The modifier row and the space bar */}
      <div className="kb-row">
        {["ctrl", "win", "alt"].map((label) => (
          <Keycap key={label} id={`left-${label}`} width={1.25} mod>
            {label}
          </Keycap>
        ))}
        <Keycap id="space" width={6.25} tint={tintable ? "thumb" : null}>
          {""}
        </Keycap>
        {["alt", "fn", "menu", "ctrl"].map((label) => (
          <Keycap key={label} id={`right-${label}`} width={1.25} mod>
            {label}
          </Keycap>
        ))}
      </div>
    </div>
  );
});
