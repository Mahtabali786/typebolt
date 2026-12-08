import type { BoardMode, KeyboardLayout, KeyStat } from "@typinglab/shared";
import { gsap } from "gsap";
import { useLayoutEffect, useRef, type CSSProperties } from "react";

import { cx } from "@/lib/cx";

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

/** Row indent in key widths, giving the staggered look of a real keyboard. */
const ROW_OFFSET = [0, 0.5, 0.75, 1.25];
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
  showNumberRow?: boolean;
  numpad?: boolean;
  /** Tint each key by the finger that presses it. */
  fingerColors?: boolean;
  /** Lift the next key (null or absent: no animation). */
  motion?: BoardMotion | null;
  className?: string;
}

/**
 * The Grid Board: an on-screen keyboard that guides the next key, or maps where errors
 * happen. Purely presentational; it receives the next character and statistics as props.
 */
export function GridBoard({
  mode,
  layout,
  nextChar,
  keyStats,
  showNumberRow = false,
  numpad = false,
  fingerColors = false,
  motion = null,
  className,
}: GridBoardProps) {
  const board = useRef<HTMLDivElement>(null);
  const lifted = useRef<Element | null>(null);

  // The next key lifts; the one before settles back with a small press.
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
      gsap.to(next, {
        y: motion.y,
        scale: motion.scale,
        duration: motion.duration,
        ease: motion.ease,
        overwrite: true,
      });
    }
  });

  if (mode === "OFF") return null;
  if (numpad) return <NumpadBoard mode={mode} nextChar={nextChar ?? null} className={className} />;

  const target: KeyLocation | null = nextChar ? locateKey(nextChar, layout) : null;
  const heat = mode === "HEAT" && keyStats ? heatByKey(keyStats, layout) : null;
  const showTarget = mode !== "HEAT" && target !== null;
  const shiftKey = showTarget && target.shift ? shiftSide(target.finger) : null;
  const rows = LAYOUT_ROWS[layout].base;

  return (
    <div
      className={cx(
        "flex flex-col items-center gap-3 [--key:2.25rem] max-sm:[--key:1.6rem]",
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
        className="inline-flex flex-col gap-1.5 rounded-2xl bg-surface p-3 shadow-sm ring-1 ring-border/50"
      >
        {rows.map((row, rowIndex) => {
          if (rowIndex === 0 && !showNumberRow) return null;
          return (
            <div
              key={row}
              className="flex gap-1.5"
              style={{
                paddingInlineStart: `calc(${String(ROW_OFFSET[rowIndex] ?? 0)} * var(--key))`,
              }}
            >
              {rowIndex === 3 && mode === "GUIDE" && <ShiftKey active={shiftKey === "left"} />}
              {Array.from(row).map((char, column) => {
                const isTarget = showTarget && target.row === rowIndex && target.column === column;
                const isHome = HOME_KEYS.some(
                  (key) => key.row === rowIndex && key.column === column,
                );
                const keyHeat = heat?.get(`${String(rowIndex)}:${String(column)}`);
                const tinted = fingerColors && !isTarget && mode !== "HEAT";
                return (
                  <span
                    key={`${char}-${String(column)}`}
                    data-target={isTarget ? "" : undefined}
                    style={tinted ? fingerStyle(fingerAt({ row: rowIndex, column })) : undefined}
                    title={
                      keyHeat
                        ? `${char}: ${(keyHeat.rate * 100).toFixed(1)}% errors · ${Math.round(keyHeat.latency)} ms`
                        : undefined
                    }
                    className={cx(
                      "relative flex size-(--key) items-center justify-center rounded-lg font-mono text-xs transition-colors",
                      isTarget
                        ? "z-10 bg-accent text-accent-fg shadow-md"
                        : tinted
                          ? ""
                          : "bg-surface-muted text-fg-muted",
                    )}
                  >
                    <span className={cx(isHome && "underline decoration-2 underline-offset-4")}>
                      {char}
                    </span>
                    <HeatDot heat={keyHeat} />
                  </span>
                );
              })}
              {rowIndex === 3 && mode === "GUIDE" && <ShiftKey active={shiftKey === "right"} />}
            </div>
          );
        })}
        <div className="flex justify-center">
          <span
            data-target={showTarget && target.row === 4 ? "" : undefined}
            style={
              fingerColors && !(showTarget && target.row === 4) && mode !== "HEAT"
                ? fingerStyle("thumb")
                : undefined
            }
            className={cx(
              "flex h-(--key) w-[calc(6*var(--key))] items-center justify-center rounded-lg font-mono text-[10px]",
              showTarget && target.row === 4
                ? "bg-accent text-accent-fg shadow-md"
                : !fingerColors || mode === "HEAT"
                  ? "bg-surface-muted text-fg-muted"
                  : "",
            )}
          >
            space
          </span>
        </div>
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
}

function ShiftKey({ active }: { active: boolean }) {
  return (
    <span
      className={cx(
        "flex h-(--key) w-[calc(1.6*var(--key))] items-center justify-center rounded-md font-mono text-[10px]",
        active ? "bg-accent text-accent-fg" : "bg-surface-muted text-fg-muted",
      )}
    >
      shift
    </span>
  );
}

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
