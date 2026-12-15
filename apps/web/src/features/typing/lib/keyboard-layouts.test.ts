import { fingerFor, KEYBOARD_LAYOUTS, QWERTY_ROWS } from "@typinglab/shared";
import { describe, expect, it } from "vitest";

import {
  fingerName,
  isMainRowNumberCode,
  LAYOUT_ROWS,
  locateKey,
  NUMPAD_KEYS,
  shiftSide,
} from "./keyboard-layouts";

describe("keyboard layouts", () => {
  it("agrees with the academy's finger chart on every US key", () => {
    for (const row of [...QWERTY_ROWS.base, ...QWERTY_ROWS.shift]) {
      for (const char of row) {
        const academy = fingerFor(char);
        expect(locateKey(char, "qwerty-us"), char).toMatchObject({
          finger: academy?.finger,
          shift: academy?.shift,
        });
      }
    }
  });

  it("every layout uses the same physical grid and has a shifted twin for each row", () => {
    for (const layout of KEYBOARD_LAYOUTS) {
      const rows = LAYOUT_ROWS[layout];
      expect(rows.base.map((row) => Array.from(row).length)).toEqual([13, 13, 11, 10]);
      expect(rows.shift.map((row) => Array.from(row).length)).toEqual([13, 13, 11, 10]);
    }
  });

  it("locates keys with the standard finger", () => {
    expect(locateKey("f", "qwerty-us")).toEqual({
      row: 2,
      column: 3,
      finger: "left-index",
      shift: false,
    });
    expect(locateKey("j", "qwerty-us")?.finger).toBe("right-index");
    expect(locateKey("q", "qwerty-us")?.finger).toBe("left-pinky");
    expect(locateKey(" ", "qwerty-us")?.finger).toBe("thumb");
  });

  it("follows the chosen layout", () => {
    // On Dvorak the home-row "u" sits where QWERTY has "f".
    expect(locateKey("u", "dvorak")).toMatchObject({ row: 2, column: 3 });
    // QWERTZ swaps Y and Z.
    expect(locateKey("z", "qwertz-de")).toMatchObject({ row: 1, column: 5 });
    expect(locateKey("a", "azerty-fr")).toMatchObject({ row: 1, column: 0 });
  });

  it("marks characters that need Shift and names the opposite Shift", () => {
    const location = locateKey("R", "qwerty-us");
    expect(location).toMatchObject({ shift: true, finger: "left-index" });
    expect(shiftSide(location?.finger ?? "thumb")).toBe("right");
    expect(locateKey("?", "qwerty-us")).toMatchObject({ shift: true, finger: "right-pinky" });
  });

  it("returns null for characters not on the board", () => {
    expect(locateKey("ب", "qwerty-us")).toBeNull();
  });

  it("names fingers for hints", () => {
    expect(fingerName("left-index")).toBe("left index");
  });
});

describe("numeric keypad", () => {
  it("covers digits, decimal point, operators and Enter", () => {
    const chars = NUMPAD_KEYS.map((key) => key.char).sort();
    expect(chars).toEqual(
      ["\n", "*", "+", "-", ".", "/", "0", "1", "2", "3", "4", "5", "6", "7", "8", "9"].sort(),
    );
  });

  it("recognises main-keyboard number keys, which numpad mode blocks", () => {
    expect(isMainRowNumberCode("Digit5")).toBe(true);
    expect(isMainRowNumberCode("Enter")).toBe(true);
    expect(isMainRowNumberCode("Numpad5")).toBe(false);
    expect(isMainRowNumberCode("NumpadEnter")).toBe(false);
  });
});
