import { fingerFor, fingerLabel, HOME_KEY, keyLabel, type KeyFinger } from "@typinglab/shared";

/**
 * Where a finger travels for a key, in key widths: right and down are positive. The rows
 * are staggered like a real keyboard (Tab 1.5, Caps Lock 1.75, Shift 2.25 keys wide), so
 * reaching up to E moves a little left of D, and down to C a little right.
 */
const ROW_OFFSET = [0, 1.5, 1.75, 2.25] as const;

function keyCentre(row: number, column: number): number {
  return (ROW_OFFSET[row] ?? 0) + column + 0.5;
}

export interface Reach {
  /** Horizontal travel from the home key, in key widths. */
  dx: number;
  /** Rows up (negative) or down (positive) from the home row. */
  dy: number;
}

export function reachOf(located: KeyFinger): Reach {
  if (located.finger === "thumb") return { dx: 0, dy: 0 };
  const home = fingerFor(HOME_KEY[located.finger]);
  if (!home) return { dx: 0, dy: 0 };
  return {
    dx: keyCentre(located.row, located.column) - keyCentre(home.row, home.column),
    dy: located.row - home.row,
  };
}

/** "Press E with your left middle finger: reach up from D." */
export function guidance(char: string): string | null {
  const located = fingerFor(char);
  if (!located) return null;
  const finger = fingerLabel(located.finger);
  const key = char === " " ? "the space bar" : keyLabel(located.key).toUpperCase();
  const shift = located.shiftSide ? ` Hold the ${located.shiftSide} Shift.` : "";
  if (located.finger === "thumb") return `Press ${key} with either thumb.`;
  if (located.home) return `Press ${key} with your ${finger}: it rests right there.${shift}`;
  const { dx, dy } = reachOf(located);
  const home = HOME_KEY[located.finger].toUpperCase();
  const direction =
    dy < 0
      ? dy < -1
        ? "reach two rows up"
        : "reach up"
      : dy > 0
        ? "reach down"
        : dx > 0
          ? "slide right"
          : "slide left";
  return `Press ${key} with your ${finger}: ${direction} from ${home}, then come back.${shift}`;
}
