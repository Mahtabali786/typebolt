"use client";

import type { MotionIntensity, MotionLevel, TypingDisplay } from "@typinglab/shared";
import { useSyncExternalStore } from "react";

/**
 * Animation timings for each motion preset (Settings → Typing → Motion). GSAP reads these;
 * "off" means every change is applied instantly. Which animation plays where (pop or slide,
 * shake or flash…) is the player's choice in the display settings; a preset sets those
 * choices and these timings together. Reduced motion (the setting, or the system asking for
 * it) always means no animation, whatever the preset.
 */
export interface MotionPreset {
  level: Exclude<MotionLevel, "off">;
  /** Caret travel between characters. */
  caret: { duration: number; ease: string };
  /** Scrolling the text up a line. */
  line: { duration: number; ease: string };
  /** A correct character popping (the "pop" animation). */
  pop: { y: number; scale: number; duration: number; ease: string };
  /** A correct character landing (fade, slide, float, dissolve) and word completion. */
  land: { duration: number; ease: string };
  /** A mistake shaking. */
  shake: { x: number; duration: number };
  /** Numbers rolling to a new value (stats, results). */
  count: { duration: number; ease: string };
  /** Keyboard guide: the next key lifting. */
  key: { y: number; scale: number; duration: number; ease: string };
  /** Panels and cards entering. */
  enter: { y: number; duration: number; ease: string; stagger: number };
  /** Intensity: how far things travel (1 = medium). Distances above are already scaled. */
  k: number;
}

type PresetTimings = Omit<MotionPreset, "level" | "k">;

const TIMINGS: Record<Exclude<MotionLevel, "off">, PresetTimings> = {
  smooth: {
    caret: { duration: 0.16, ease: "power3.out" },
    line: { duration: 0.45, ease: "power3.inOut" },
    pop: { y: -2, scale: 1.08, duration: 0.3, ease: "power2.out" },
    land: { duration: 0.32, ease: "power2.out" },
    shake: { x: 3, duration: 0.24 },
    count: { duration: 0.5, ease: "power2.out" },
    key: { y: -2, scale: 1.05, duration: 0.25, ease: "power2.out" },
    enter: { y: 12, duration: 0.55, ease: "power3.out", stagger: 0.05 },
  },
  playful: {
    caret: { duration: 0.2, ease: "back.out(2.2)" },
    line: { duration: 0.5, ease: "elastic.out(1, 0.8)" },
    pop: { y: -4, scale: 1.18, duration: 0.32, ease: "back.out(3)" },
    land: { duration: 0.32, ease: "back.out(3)" },
    shake: { x: 4, duration: 0.24 },
    count: { duration: 0.45, ease: "power3.out" },
    key: { y: -3, scale: 1.1, duration: 0.3, ease: "back.out(3)" },
    enter: { y: 18, duration: 0.6, ease: "back.out(1.6)", stagger: 0.06 },
  },
  calm: {
    caret: { duration: 0.1, ease: "power2.out" },
    line: { duration: 0.28, ease: "power2.out" },
    pop: { y: -1, scale: 1.04, duration: 0.2, ease: "power2.out" },
    land: { duration: 0.22, ease: "power2.out" },
    shake: { x: 2, duration: 0.18 },
    count: { duration: 0.3, ease: "power2.out" },
    key: { y: -1, scale: 1.03, duration: 0.18, ease: "power2.out" },
    enter: { y: 8, duration: 0.35, ease: "power2.out", stagger: 0.04 },
  },
  energetic: {
    caret: { duration: 0.09, ease: "power4.out" },
    line: { duration: 0.3, ease: "back.out(1.4)" },
    pop: { y: -5, scale: 1.25, duration: 0.24, ease: "back.out(4)" },
    land: { duration: 0.22, ease: "back.out(3)" },
    shake: { x: 5, duration: 0.2 },
    count: { duration: 0.3, ease: "power3.out" },
    key: { y: -4, scale: 1.14, duration: 0.2, ease: "back.out(4)" },
    enter: { y: 22, duration: 0.4, ease: "back.out(2)", stagger: 0.04 },
  },
  // Arcade: stepped eases move in pixel-like jumps.
  retro: {
    caret: { duration: 0.08, ease: "steps(2)" },
    line: { duration: 0.32, ease: "steps(4)" },
    pop: { y: -3, scale: 1.15, duration: 0.24, ease: "steps(3)" },
    land: { duration: 0.24, ease: "steps(3)" },
    shake: { x: 4, duration: 0.24 },
    count: { duration: 0.4, ease: "steps(6)" },
    key: { y: -2, scale: 1.08, duration: 0.2, ease: "steps(2)" },
    enter: { y: 16, duration: 0.4, ease: "steps(5)", stagger: 0.05 },
  },
  minimal: {
    caret: { duration: 0.06, ease: "power1.out" },
    line: { duration: 0.16, ease: "power1.out" },
    pop: { y: -1, scale: 1.02, duration: 0.12, ease: "power1.out" },
    land: { duration: 0.14, ease: "power1.out" },
    shake: { x: 1.5, duration: 0.12 },
    count: { duration: 0.15, ease: "power1.out" },
    key: { y: -1, scale: 1.02, duration: 0.12, ease: "power1.out" },
    enter: { y: 4, duration: 0.2, ease: "power1.out", stagger: 0.02 },
  },
  cyber: {
    caret: { duration: 0.1, ease: "expo.out" },
    line: { duration: 0.35, ease: "expo.inOut" },
    pop: { y: -2, scale: 1.12, duration: 0.22, ease: "expo.out" },
    land: { duration: 0.26, ease: "expo.out" },
    shake: { x: 4, duration: 0.2 },
    count: { duration: 0.35, ease: "expo.out" },
    key: { y: -2, scale: 1.08, duration: 0.2, ease: "expo.out" },
    enter: { y: 14, duration: 0.45, ease: "expo.out", stagger: 0.04 },
  },
  float: {
    caret: { duration: 0.24, ease: "sine.out" },
    line: { duration: 0.6, ease: "sine.inOut" },
    pop: { y: -3, scale: 1.06, duration: 0.5, ease: "sine.out" },
    land: { duration: 0.55, ease: "sine.out" },
    shake: { x: 2, duration: 0.3 },
    count: { duration: 0.6, ease: "sine.out" },
    key: { y: -3, scale: 1.05, duration: 0.4, ease: "sine.out" },
    enter: { y: 20, duration: 0.8, ease: "sine.out", stagger: 0.07 },
  },
};

export const INTENSITY: Record<MotionIntensity, number> = { low: 0.55, medium: 1, high: 1.5 };

/** A preset with its distances scaled by an intensity (durations and eases unchanged). */
export function motionPreset(
  level: Exclude<MotionLevel, "off">,
  intensity: MotionIntensity = "medium",
): MotionPreset {
  const k = INTENSITY[intensity];
  const base = TIMINGS[level];
  const grow = (scale: number) => 1 + (scale - 1) * k;
  return {
    ...base,
    level,
    k,
    pop: { ...base.pop, y: base.pop.y * k, scale: grow(base.pop.scale) },
    shake: { ...base.shake, x: base.shake.x * k },
    key: { ...base.key, y: base.key.y * k, scale: grow(base.key.scale) },
    enter: { ...base.enter, y: base.enter.y * k },
  };
}

// One object per preset and intensity, so components can depend on it without re-running.
const cache = new Map<string, MotionPreset>();
function cachedPreset(level: Exclude<MotionLevel, "off">, intensity: MotionIntensity) {
  const key = `${level}:${intensity}`;
  let preset = cache.get(key);
  if (!preset) {
    preset = motionPreset(level, intensity);
    cache.set(key, preset);
  }
  return preset;
}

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

export type MotionSettings = Pick<TypingDisplay, "motion" | "motionIntensity" | "reducedMotion">;

/** The preset to animate with, or null for no animation (off, or reduced motion). */
export function useMotion(display: MotionSettings): MotionPreset | null {
  const system = useReducedMotion();
  if (system || display.reducedMotion || display.motion === "off") return null;
  return cachedPreset(display.motion, display.motionIntensity);
}
