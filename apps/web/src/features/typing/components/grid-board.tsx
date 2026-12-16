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
export const FINGER_TINT: Record<Finger, string> = {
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
  errors: number;
  latency: number;
  /** This key's time against the average key in the test (1: average, 2: twice as slow). */
  slowness: number;
}

/** Combines stats for every character a physical key produces (e.g. "r" and "R"). */
function heatByKey(stats: Record<string, KeyStat>, layout: KeyboardLayout): Map<string, KeyHeat> {
  const totals = new Map<string, { presses: number; errors: number; latency: number }>();
  let allPresses = 0;
  let allLatency = 0;
  for (const [char, stat] of Object.entries(stats)) {
    const location = locateKey(char, layout);
    if (!location || stat.presses === 0) continue;
    const id = `${String(location.row)}:${String(location.column)}`;
    const total = totals.get(id) ?? { presses: 0, errors: 0, latency: 0 };
    total.presses += stat.presses;
    total.errors += stat.errors;
    total.latency += stat.totalLatencyMs;
    totals.set(id, total);
    allPresses += stat.presses;
    allLatency += stat.totalLatencyMs;
  }
  const average = allPresses > 0 ? allLatency / allPresses : 0;
  return new Map(
    [...totals].map(([id, total]) => {
      const latency = total.latency / total.presses;
      return [
        id,
        {
          rate: total.errors / total.presses,
          presses: total.presses,
          errors: total.errors,
          latency,
          slowness: average > 0 ? latency / average : 1,
        },
      ];
    }),
  );
}

/** Error level 1–4 (0: none): how strongly the key is tinted with the error colour. */
function errorLevel(rate: number): number {
  if (rate <= 0) return 0;
  if (rate < 0.05) return 1;
  if (rate < 0.12) return 2;
  if (rate < 0.25) return 3;
  return 4;
}

/** A key this much slower than the average key gets a slow bar. */
const SLOW_FROM = 1.15;

/** How far the slow bar reaches (0–1): from just slow up to twice the average time. */
function slowShare(slowness: number): number {
  return Math.max(0.35, Math.min(1, (slowness - SLOW_FROM) / (2 - SLOW_FROM)));
}

/** The heat map's key: what the colours and bars mean. */
function HeatLegend() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-fg-muted">
      <span className="flex items-center gap-2">
        Errors
        <span className="flex gap-0.5" aria-hidden="true">
          {[1, 2, 3, 4].map((level) => (
            <span key={level} className="kb-swatch" data-heat={level} />
          ))}
        </span>
        few → many
      </span>
      <span className="flex items-center gap-2">
        <span className="kb-swatch-slow" aria-hidden="true" />
        Slower than your average
      </span>
      <span className="flex items-center gap-2">
        <span className="kb-swatch" data-unused="" aria-hidden="true" />
        Not typed
      </span>
    </div>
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
  /**
   * Heat mode: a typed key was clicked (its character). Makes the keys pickable; the
   * result's keyboard opens a drill for the key.
   */
  onKeySelect?: ((char: string) => void) | undefined;
  /** "large": the Typing Academy's teaching keyboard, sized to fill its column, phones too. */
  size?: "default" | "large";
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
  onKeySelect,
  size = "default",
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
        "flex flex-col items-center gap-3",
        size === "large"
          ? "[--u:1.18rem] min-[400px]:[--u:1.38rem] sm:[--u:2.15rem] lg:[--u:2.6rem]"
          : "[--u:1.6rem] sm:[--u:2.05rem] lg:[--u:2.3rem]",
        className,
      )}
    >
      <div
        role="img"
        aria-label={
          mode === "HEAT"
            ? "Keyboard heat map: red keys had errors, bars mark slow keys"
            : target
              ? `Next key ${nextChar === " " ? "space" : (nextChar ?? "")}, ${fingerName(target.finger)} finger`
              : "Keyboard"
        }
        ref={board}
        className="kb-case relative"
        data-heat-map={heat ? "" : undefined}
        data-pickable={heat && onKeySelect ? "" : undefined}
        onClick={
          heat && onKeySelect
            ? (event) => {
                const key = (event.target as HTMLElement).closest<HTMLElement>(
                  "[data-used][data-char]",
                );
                if (key?.dataset.char) onKeySelect(key.dataset.char);
              }
            : undefined
        }
      >
        <KeyPlate layout={layout} heat={heat} tintable={tintable} />
        {pressing && <KeyPress board={board} layout={layout} />}
      </div>

      {heat && <HeatLegend />}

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
                <span className="font-semibold text-fg">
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
  char,
  children,
}: {
  id: string;
  /** The character a letter, digit or symbol key types (absent for space and modifiers). */
  char?: string | undefined;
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
      data-heat={heat ? errorLevel(heat.rate) : undefined}
      data-slow={heat && heat.slowness >= SLOW_FROM ? "" : undefined}
      data-used={heat ? "" : undefined}
      data-char={char}
      className="kb-key"
      style={
        {
          "--w": width,
          ...(tint && { "--tint": FINGER_TINT[tint] }),
          ...(heat && { "--slow": slowShare(heat.slowness) }),
        } as CSSProperties
      }
    >
      <span className={cx("kb-legend", homing && "kb-homing")}>{children}</span>
      {heat && heat.slowness >= SLOW_FROM && <span className="kb-slow" aria-hidden="true" />}
      {heat && title && (
        <span className="kb-tip" role="tooltip">
          <strong>{title}</strong>
          <span>
            {String(heat.presses)} {heat.presses === 1 ? "press" : "presses"}
          </span>
          <span className={heat.errors > 0 ? "text-error" : undefined}>
            {heat.errors === 0
              ? "No errors"
              : `${String(heat.errors)} ${heat.errors === 1 ? "error" : "errors"} · ${(heat.rate * 100).toFixed(0)}%`}
          </span>
          <span>
            {String(Math.round(heat.latency))} ms
            {heat.slowness >= SLOW_FROM
              ? ` · ${heat.slowness.toFixed(1)}× your average`
              : heat.slowness <= 0.87
                ? " · quicker than average"
                : " · about average"}
          </span>
          <span className="kb-tip-action">Click to drill this key</span>
        </span>
      )}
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
              "flex min-h-(--key) min-w-(--key) items-center justify-center rounded-md text-xs",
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
              Next: <span className="font-semibold text-fg">{target.label}</span> with your{" "}
              {fingerName(target.finger)}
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
        title={keyHeat ? char.toUpperCase() : undefined}
        heat={keyHeat}
        char={char}
      >
        {char}
      </Keycap>
    );
  };

  const space = locateKey(" ", layout);
  const spaceHeat = space ? heat?.get(`${String(space.row)}:${String(space.column)}`) : undefined;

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
        <Keycap
          id="space"
          width={6.25}
          tint={tintable ? "thumb" : null}
          heat={spaceHeat}
          title={spaceHeat ? "Space" : undefined}
        >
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
