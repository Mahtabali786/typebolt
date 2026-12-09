"use client";

import type { KeyboardLayout } from "@typinglab/shared";
import { memo, useEffect, type RefObject } from "react";

import { locateKey } from "../lib/keyboard-layouts";
import { keyName } from "../lib/sound/settings";

const NAMED: Record<string, string> = {
  Backspace: "backspace",
  Enter: "enter",
  Tab: "tab",
  CapsLock: "caps",
};

/** The on-screen key for a key press, as the board's `data-key` names it. */
function keyId(event: KeyboardEvent, layout: KeyboardLayout): string | null {
  const name = keyName(event);
  if (name === "Shift") return event.location === 2 ? "shift-right" : "shift-left";
  const named = NAMED[name];
  if (named) return named;
  if (event.key.length !== 1) return null;
  const location = locateKey(event.key, layout);
  if (!location) return null;
  if (location.finger === "thumb") return "space";
  return `${String(location.row)}:${String(location.column)}`;
}

/**
 * The on-screen keys go down with the real ones: one short compositor-only animation per
 * press (no drawing, no React render), so it costs the keystroke next to nothing.
 */
export const KeyPress = memo(function KeyPress({
  board,
  layout,
}: {
  board: RefObject<HTMLDivElement | null>;
  layout: KeyboardLayout;
}) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.isComposing || !target?.closest("[data-typing-input]")) return;
      const id = keyId(event, layout);
      const key = id ? board.current?.querySelector<HTMLElement>(`[data-key="${id}"]`) : null;
      if (!key || typeof key.animate !== "function") return;
      const travel = Math.max(1.5, key.offsetHeight * 0.07);
      key.animate(
        [
          { translate: "0 0" },
          // Down almost at once, like the real key, then a softer rise.
          { translate: `0 ${travel.toFixed(1)}px`, offset: 0.18 },
          { translate: "0 0" },
        ],
        { duration: 160, easing: "cubic-bezier(.2,.7,.3,1)" },
      );
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [board, layout]);
  return null;
});
