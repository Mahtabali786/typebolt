"use client";

import { useEffect } from "react";

import { SLOW_FRAMES_KEY, useAppearanceStore } from "@/stores/appearance-store";

/** Frames per sample window (about 1.5 s at 60 Hz). */
const WINDOW = 90;
/** The same window in time, where long frames are reported by the browser. */
const WINDOW_MS = 1500;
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
    const slowDown = () => {
      sessionStorage.setItem(SLOW_FRAMES_KEY, "1");
      useAppearanceStore.getState().setLightSignals({ slowFrames: true });
    };
    // Where the browser reports long frames itself, listen to that: a script counting every
    // frame keeps the page drawing on every refresh, and that held each keystroke back a
    // frame. Several long frames within a window mean the machine can't keep up.
    if (
      typeof PerformanceObserver !== "undefined" &&
      PerformanceObserver.supportedEntryTypes.includes("long-animation-frame")
    ) {
      const started = performance.now();
      let windowStart = started + WARM_UP_MS;
      let long = 0;
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (document.hidden || entry.startTime < started + WARM_UP_MS) continue;
          if (entry.startTime - windowStart > WINDOW_MS) {
            windowStart = entry.startTime;
            long = 0;
          }
          long += entry.duration;
          if (long / WINDOW_MS >= SLOW_SHARE) {
            observer.disconnect();
            slowDown();
            return;
          }
        }
      });
      observer.observe({ type: "long-animation-frame" });
      return () => {
        observer.disconnect();
      };
    }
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
        slowDown();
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
