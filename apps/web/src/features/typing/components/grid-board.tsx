import type { BoardMode, KeyboardLayout, KeyStat } from "@typinglab/shared";

import { cx } from "@/lib/cx";

import {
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
  className,
}: GridBoardProps) {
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
        className="inline-flex flex-col gap-1.5 rounded-xl border border-border bg-surface p-2.5"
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
                return (
                  <span
                    key={`${char}-${String(column)}`}
                    title={
                      keyHeat
                        ? `${char}: ${(keyHeat.rate * 100).toFixed(1)}% errors · ${Math.round(keyHeat.latency)} ms`
                        : undefined
                    }
                    className={cx(
                      "relative flex size-(--key) items-center justify-center rounded-md font-mono text-xs transition-colors",
                      isTarget ? "bg-accent text-accent-fg" : "bg-surface-muted text-fg-muted",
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
            className={cx(
              "flex h-(--key) w-[calc(6*var(--key))] items-center justify-center rounded-md font-mono text-[10px]",
              showTarget && target.row === 4
                ? "bg-accent text-accent-fg"
                : "bg-surface-muted text-fg-subtle",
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
                    : "bg-surface-muted text-fg-subtle",
                )}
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
        active ? "bg-accent text-accent-fg" : "bg-surface-muted text-fg-subtle",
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
