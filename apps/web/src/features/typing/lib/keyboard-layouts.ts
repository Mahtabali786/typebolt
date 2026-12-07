import type { KeyboardLayout } from "@typinglab/shared";

/**
 * Physical keyboard model for the Grid Board. Every layout uses the same physical grid
 * (number row 13 keys, top 13, home 11, bottom 10); only the printed characters differ.
 * Fingers follow standard touch-typing assignment by physical column.
 */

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

export const FINGERS: readonly Finger[] = [
  "left-pinky",
  "left-ring",
  "left-middle",
  "left-index",
  "right-index",
  "right-middle",
  "right-ring",
  "right-pinky",
];

interface LayoutRows {
  /** Unshifted characters per row (number, top, home, bottom). */
  base: [string, string, string, string];
  shift: [string, string, string, string];
}

export const LAYOUT_ROWS: Record<KeyboardLayout, LayoutRows> = {
  "qwerty-us": {
    base: ["`1234567890-=", "qwertyuiop[]\\", "asdfghjkl;'", "zxcvbnm,./"],
    shift: ["~!@#$%^&*()_+", "QWERTYUIOP{}|", 'ASDFGHJKL:"', "ZXCVBNM<>?"],
  },
  "qwerty-uk": {
    base: ["`1234567890-=", "qwertyuiop[]#", "asdfghjkl;'", "zxcvbnm,./"],
    shift: ['¬!"£$%^&*()_+', "QWERTYUIOP{}~", "ASDFGHJKL:@", "ZXCVBNM<>?"],
  },
  "qwertz-de": {
    base: ["^1234567890ß´", "qwertzuiopü+#", "asdfghjklöä", "yxcvbnm,.-"],
    shift: ['°!"§$%&/()=?`', "QWERTZUIOPÜ*'", "ASDFGHJKLÖÄ", "YXCVBNM;:_"],
  },
  "azerty-fr": {
    base: ["²&é\"'(-è_çà)=", "azertyuiop^$*", "qsdfghjklmù", "wxcvbn,;:!"],
    shift: ["³1234567890°+", "AZERTYUIOP¨£µ", "QSDFGHJKLM%", "WXCVBN?./§"],
  },
  dvorak: {
    base: ["`1234567890[]", "',.pyfgcrl/=\\", "aoeuidhtns-", ";qjkxbmwvz"],
    shift: ["~!@#$%^&*(){}", '"<>PYFGCRL?+|', "AOEUIDHTNS_", ":QJKXBMWVZ"],
  },
  colemak: {
    base: ["`1234567890-=", "qwfpgjluy;[]\\", "arstdhneio'", "zxcvbkm,./"],
    shift: ["~!@#$%^&*()_+", "QWFPGJLUY:{}|", 'ARSTDHNEIO"', "ZXCVBKM<>?"],
  },
};

/** Finger per physical column, by row. */
const FINGER_COLUMNS: readonly (readonly Finger[])[] = [
  [
    "left-pinky",
    "left-pinky",
    "left-ring",
    "left-middle",
    "left-index",
    "left-index",
    "right-index",
    "right-index",
    "right-middle",
    "right-ring",
    "right-pinky",
    "right-pinky",
    "right-pinky",
  ],
  [
    "left-pinky",
    "left-ring",
    "left-middle",
    "left-index",
    "left-index",
    "right-index",
    "right-index",
    "right-middle",
    "right-ring",
    "right-pinky",
    "right-pinky",
    "right-pinky",
    "right-pinky",
  ],
  [
    "left-pinky",
    "left-ring",
    "left-middle",
    "left-index",
    "left-index",
    "right-index",
    "right-index",
    "right-middle",
    "right-ring",
    "right-pinky",
    "right-pinky",
  ],
  [
    "left-pinky",
    "left-ring",
    "left-middle",
    "left-index",
    "left-index",
    "right-index",
    "right-index",
    "right-middle",
    "right-ring",
    "right-pinky",
  ],
];

/** Home-row anchor keys (bumps on F and J): physical row 2, columns 3 and 6. */
export const HOME_KEYS: readonly KeyPosition[] = [
  { row: 2, column: 3 },
  { row: 2, column: 6 },
];

export interface KeyPosition {
  row: number;
  column: number;
}

export interface KeyLocation extends KeyPosition {
  finger: Finger;
  /** The character needs Shift; touch typists use the opposite hand's Shift. */
  shift: boolean;
}

export const SPACE_KEY = { row: 4, column: 0 } as const;

export function fingerAt(position: KeyPosition): Finger {
  if (position.row === SPACE_KEY.row) return "thumb";
  return FINGER_COLUMNS[position.row]?.[position.column] ?? "right-pinky";
}

/** Physical key, finger and Shift needed for a character in a layout (null if not on the board). */
export function locateKey(char: string, layout: KeyboardLayout): KeyLocation | null {
  if (char === " ") return { ...SPACE_KEY, finger: "thumb", shift: false };
  const rows = LAYOUT_ROWS[layout];
  for (const [layer, shift] of [
    [rows.base, false],
    [rows.shift, true],
  ] as const) {
    for (let row = 0; row < layer.length; row++) {
      const column = Array.from(layer[row] ?? "").indexOf(char);
      if (column !== -1) return { row, column, finger: fingerAt({ row, column }), shift };
    }
  }
  return null;
}

/** "left index", "right pinky", "thumb". */
export function fingerName(finger: Finger): string {
  return finger.replace("-", " ");
}

/** The Shift key a touch typist uses for a key: the one on the other hand. */
export function shiftSide(finger: Finger): "left" | "right" {
  return finger.startsWith("left") ? "right" : "left";
}

// --- Numeric keypad ---------------------------------------------------------------------

export interface NumpadKey {
  label: string;
  /** Character the key types ("\n" for Enter). */
  char: string;
  finger: Finger;
  /** Grid placement (CSS grid, 4 columns × 5 rows). */
  column: number;
  row: number;
  columnSpan?: number;
  rowSpan?: number;
}

export const NUMPAD_KEYS: readonly NumpadKey[] = [
  { label: "/", char: "/", finger: "right-middle", column: 2, row: 1 },
  { label: "*", char: "*", finger: "right-ring", column: 3, row: 1 },
  { label: "-", char: "-", finger: "right-pinky", column: 4, row: 1 },
  { label: "7", char: "7", finger: "right-index", column: 1, row: 2 },
  { label: "8", char: "8", finger: "right-middle", column: 2, row: 2 },
  { label: "9", char: "9", finger: "right-ring", column: 3, row: 2 },
  { label: "+", char: "+", finger: "right-pinky", column: 4, row: 2, rowSpan: 2 },
  { label: "4", char: "4", finger: "right-index", column: 1, row: 3 },
  { label: "5", char: "5", finger: "right-middle", column: 2, row: 3 },
  { label: "6", char: "6", finger: "right-ring", column: 3, row: 3 },
  { label: "1", char: "1", finger: "right-index", column: 1, row: 4 },
  { label: "2", char: "2", finger: "right-middle", column: 2, row: 4 },
  { label: "3", char: "3", finger: "right-ring", column: 3, row: 4 },
  { label: "Enter", char: "\n", finger: "right-pinky", column: 4, row: 4, rowSpan: 2 },
  { label: "0", char: "0", finger: "thumb", column: 1, row: 5, columnSpan: 2 },
  { label: ".", char: ".", finger: "right-ring", column: 3, row: 5 },
];

/** Keyboard codes produced by the main keyboard's number row and symbols (blocked in numpad mode). */
export function isMainRowNumberCode(code: string): boolean {
  return /^Digit\d$/.test(code) || ["Period", "Minus", "Equal", "Slash", "Enter"].includes(code);
}
