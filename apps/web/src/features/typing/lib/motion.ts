"use client";

import type { MotionLevel } from "@typinglab/shared";
import { useSyncExternalStore } from "react";

/**
 * Animation timings for each motion level (Settings → Typing → Motion). GSAP reads these;
 * "off" means every change is applied instantly. A visitor whose system asks for reduced
 * motion always gets "off", whatever the setting says.
 */
export interface MotionPreset {
  /** Caret travel between characters. */
  caret: { duration: number; ease: string };
  /** Scrolling the text up a line. */
  line: { duration: number; ease: string };
  /** A correct character landing. */
  pop: { y: number; scale: number; duration: number; ease: string } | null;
  /** A mistake. */
  shake: { x: number; duration: number } | null;
  /** Numbers rolling to a new value (stats, results). */
  count: { duration: number; ease: string };
  /** Keyboard guide: the next key lifting. */
  key: { y: number; scale: number; duration: number; ease: string };
  /** Panels and cards entering. */
  enter: { y: number; duration: number; ease: string; stagger: number };
}

export const MOTION_PRESETS: Record<Exclude<MotionLevel, "off">, MotionPreset> = {
  playful: {
    caret: { duration: 0.2, ease: "back.out(2.2)" },
    line: { duration: 0.5, ease: "elastic.out(1, 0.8)" },
    pop: { y: -4, scale: 1.18, duration: 0.32, ease: "back.out(3)" },
    shake: { x: 4, duration: 0.24 },
    count: { duration: 0.45, ease: "power3.out" },
    key: { y: -3, scale: 1.1, duration: 0.3, ease: "back.out(3)" },
    enter: { y: 18, duration: 0.6, ease: "back.out(1.6)", stagger: 0.06 },
  },
  calm: {
    caret: { duration: 0.1, ease: "power2.out" },
    line: { duration: 0.28, ease: "power2.out" },
    pop: null,
    shake: { x: 2, duration: 0.18 },
    count: { duration: 0.3, ease: "power2.out" },
    key: { y: -1, scale: 1.03, duration: 0.18, ease: "power2.out" },
    enter: { y: 8, duration: 0.35, ease: "power2.out", stagger: 0.04 },
  },
};

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void) {
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", onChange);
  return () => {
    media.removeEventListener("change", onChange);
  };
}

/** Whether the system asks for reduced motion (true on the server, until the browser says). */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => true,
  );
}

/** The preset to animate with, or null for no animation. */
export function useMotion(level: MotionLevel): MotionPreset | null {
  const reduced = useReducedMotion();
  if (reduced || level === "off") return null;
  return MOTION_PRESETS[level];
}
