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

/** How long a pressed key stays lit. */
const LIT_MS = 240;

/**
 * The key you press lights up on the board, in the theme's accent, or its error colour when
 * it isn't the key the text wanted (see `.kb-key[data-pressed]`), and (with
 * `move`) goes down with the real one. One attribute and, with motion, one compositor-only
 * animation per press: no drawing, no React render.
 */
export const KeyPress = memo(function KeyPress({
  board,
  layout,
  move = true,
}: {
  board: RefObject<HTMLDivElement | null>;
  layout: KeyboardLayout;
  move?: boolean;
}) {
  useEffect(() => {
    const timers = new Map<HTMLElement, ReturnType<typeof setTimeout>>();
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.isComposing || !target?.closest("[data-typing-input]")) return;
      const id = keyId(event, layout);
      const key = id ? board.current?.querySelector<HTMLElement>(`[data-key="${id}"]`) : null;
      if (!key) return;

      // Read before the text moves on: the board still marks the key that was wanted.
      const guided = board.current?.querySelector("[data-target]") !== null;
      const miss = guided && key.dataset.mod === undefined && key.dataset.target === undefined;
      key.dataset.pressed = miss ? "miss" : "hit";
      clearTimeout(timers.get(key));
      timers.set(
        key,
        setTimeout(() => {
          delete key.dataset.pressed;
          timers.delete(key);
        }, LIT_MS),
      );

      if (!move || typeof key.animate !== "function") return;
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
      for (const [key, timer] of timers) {
        clearTimeout(timer);
        delete key.dataset.pressed;
      }
    };
  }, [board, layout, move]);
  return null;
});
