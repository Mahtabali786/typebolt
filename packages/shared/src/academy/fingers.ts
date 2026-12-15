/**
 * Touch-typing finger assignment on a US QWERTY keyboard: which finger presses each key,
 * where that finger rests and which Shift goes with a capital. The Typing Academy's
 * keyboard, hands and drills all read from here, and the web keyboard takes its finger
 * columns from `FINGER_COLUMNS`, so the course never contradicts the on-screen board.
 */

import type { Hand } from "../text/hands.js";

export type Finger =
  | "left-pinky"
  | "left-ring"
  | "left-middle"
  | "left-index"
  | "right-index"
  | "right-middle"
  | "right-ring"
  | "right-pinky"
  | "thumb";

/** The eight typing fingers, left to right (the thumbs only press the space bar). */
export const FINGERS: readonly Exclude<Finger, "thumb">[] = [
  "left-pinky",
  "left-ring",
  "left-middle",
  "left-index",
  "right-index",
  "right-middle",
  "right-ring",
  "right-pinky",
];

/** US QWERTY, unshifted and shifted, by physical row: number, top, home, bottom. */
export const QWERTY_ROWS = {
  base: ["`1234567890-=", "qwertyuiop[]\\", "asdfghjkl;'", "zxcvbnm,./"],
  shift: ["~!@#$%^&*()_+", "QWERTYUIOP{}|", 'ASDFGHJKL:"', "ZXCVBNM<>?"],
} as const;

/** Physical row indexes; the space bar is row 4. */
export const ROWS = { number: 0, top: 1, home: 2, bottom: 3, space: 4 } as const;
export type RowName = keyof typeof ROWS;

const L5 = "left-pinky";
const L4 = "left-ring";
const L3 = "left-middle";
const L2 = "left-index";
const R2 = "right-index";
const R3 = "right-middle";
const R4 = "right-ring";
const R5 = "right-pinky";

/**
 * Finger per physical column, by row. The keyboard's rows are staggered, so the columns
 * line up diagonally: 1 Q A Z belong to the left pinky, 5 6 T Y G H B N to the index
 * fingers' reaches, and the right pinky takes everything from 0 P ; / outward.
 */
export const FINGER_COLUMNS: readonly (readonly Finger[])[] = [
  // ` 1 2 3 4 5 6 7 8 9 0 - =
  [L5, L5, L4, L3, L2, L2, R2, R2, R3, R4, R5, R5, R5],
  // q w e r t y u i o p [ ] \
  [L5, L4, L3, L2, L2, R2, R2, R3, R4, R5, R5, R5, R5],
  // a s d f g h j k l ; '
  [L5, L4, L3, L2, L2, R2, R2, R3, R4, R5, R5],
  // z x c v b n m , . /
  [L5, L4, L3, L2, L2, R2, R2, R3, R4, R5],
];

/** Where each finger rests: the home row, with bumps on F and J. */
export const HOME_KEY: Readonly<Record<Finger, string>> = {
  "left-pinky": "a",
  "left-ring": "s",
  "left-middle": "d",
  "left-index": "f",
  "right-index": "j",
  "right-middle": "k",
  "right-ring": "l",
  "right-pinky": ";",
  thumb: " ",
};

/** The eight home keys, left to right. */
export const HOME_ROW = "asdfjkl;";

export interface KeyFinger {
  /** The key's unshifted character (" " for space). */
  key: string;
  row: number;
  column: number;
  finger: Finger;
  hand: Hand | null;
  /** The character needs Shift. */
  shift: boolean;
  /** The Shift to hold: the one on the other hand from the typing finger. */
  shiftSide: Hand | null;
  /** The key is the finger's own home key (no reach). */
  home: boolean;
}

export const handOf = (finger: Finger): Hand | null =>
  finger === "thumb" ? null : finger.startsWith("left") ? "left" : "right";

const otherHand = (hand: Hand): Hand => (hand === "left" ? "right" : "left");

/** Finger, key and Shift for a character on US QWERTY; null for characters not on it. */
export function fingerFor(char: string): KeyFinger | null {
  if (char === " ") {
    return {
      key: " ",
      row: ROWS.space,
      column: 0,
      finger: "thumb",
      hand: null,
      shift: false,
      shiftSide: null,
      home: true,
    };
  }
  for (const shift of [false, true]) {
    const layer = shift ? QWERTY_ROWS.shift : QWERTY_ROWS.base;
    for (let row = 0; row < layer.length; row++) {
      const column = (layer[row] ?? "").indexOf(char);
      if (column === -1) continue;
      const finger = FINGER_COLUMNS[row]?.[column];
      const key = QWERTY_ROWS.base[row]?.[column];
      if (!finger || key === undefined) return null;
      const hand = handOf(finger);
      return {
        key,
        row,
        column,
        finger,
        hand,
        shift,
        shiftSide: shift && hand ? otherHand(hand) : null,
        home: HOME_KEY[finger] === key,
      };
    }
  }
  return null;
}

/** "left index finger", "right pinky", "thumb". */
export function fingerLabel(finger: Finger, withWord = true): string {
  if (finger === "thumb") return "thumb";
  const [hand, name] = finger.split("-");
  return `${hand ?? ""} ${name ?? ""}${withWord && name !== "pinky" ? " finger" : ""}`;
}

/** Every key (unshifted character) a finger presses on the main keyboard. */
export function keysOfFinger(finger: Finger): string[] {
  if (finger === "thumb") return [" "];
  const keys: string[] = [];
  FINGER_COLUMNS.forEach((columns, row) => {
    columns.forEach((owner, column) => {
      const key = QWERTY_ROWS.base[row]?.[column];
      if (owner === finger && key !== undefined) keys.push(key);
    });
  });
  return keys;
}

/** A readable name for a key: "space", "Shift", or the character itself. */
export function keyLabel(char: string): string {
  if (char === " ") return "space";
  if (char === "\n") return "Enter";
  return char;
}
