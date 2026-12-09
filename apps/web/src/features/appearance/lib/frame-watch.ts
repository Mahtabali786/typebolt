"use client";

import { useEffect } from "react";

import { SLOW_FRAMES_KEY, useAppearanceStore } from "@/stores/appearance-store";

/** Frames per sample window (about 1.5 s at 60 Hz). */
const WINDOW = 90;
/** A frame this long missed at least one refresh: the eye sees a stutter. */
const SLOW_FRAME_MS = 34;
/** Share of slow frames in a window that means the machine can't keep up. */
const SLOW_SHARE = 0.12;
/** The test's first moments (setting up, first effects) don't count. */
const WARM_UP_MS = 1000;

/**
 * While `active` (a test is running) and light mode is on auto, watches the frame rate. If
 * typing drops frames, light mode turns on for the rest of the session, and the rest of
 * the test (and every test after it) runs on the cheap version of the effects.
 */
export function useFrameWatch(active: boolean): void {
  const auto = useAppearanceStore((state) => state.lightMode === "auto");
  const alreadySlow = useAppearanceStore((state) => state.lightSignals.slowFrames);

  useEffect(() => {
    if (!active || !auto || alreadySlow) return;
    let frame = 0;
    let last = 0;
    let started = 0;
    let count = 0;
    let slow = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (!started) started = now;
      const gap = last ? now - last : 0;
      last = now;
      // A hidden tab (or the first moments of the test) says nothing about typing.
      if (document.hidden || now - started < WARM_UP_MS || gap === 0 || gap > 1000) return;
      count++;
      if (gap >= SLOW_FRAME_MS) slow++;
      if (count < WINDOW) return;
      if (slow / count >= SLOW_SHARE) {
        sessionStorage.setItem(SLOW_FRAMES_KEY, "1");
        useAppearanceStore.getState().setLightSignals({ slowFrames: true });
        cancelAnimationFrame(frame);
        return;
      }
      count = 0;
      slow = 0;
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [active, auto, alreadySlow]);
}
