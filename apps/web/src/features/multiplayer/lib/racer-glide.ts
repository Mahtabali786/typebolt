"use client";

import { useEffect, useRef } from "react";

/**
 * How far ahead of the last server update a racer may be drawn. Standings arrive twice a
 * second; past this a racer who stopped typing simply waits for the next update.
 */
export const MAX_LEAD_MS = 600;
/** How quickly the drawn position closes on the target (time constant of the ease). */
const EASE_MS = 110;

export interface GlideState {
  /** Position drawn now (0–1). */
  shown: number;
  /** Last position from the server, and when it arrived (performance.now()). */
  last: number;
  at: number;
  /** Measured speed in progress per millisecond, from successive updates. */
  speed: number;
}

/** Records a server update: the new position, and a smoothed speed from the last one. */
export function observeUpdate(state: GlideState, progress: number, now: number): GlideState {
  const elapsed = now - state.at;
  let speed = state.speed;
  if (state.at === 0) speed = 0;
  else if (progress > state.last && elapsed > 40) {
    speed = 0.5 * speed + 0.5 * ((progress - state.last) / elapsed);
  } else if (progress === state.last) speed *= 0.4;
  else if (progress < state.last) speed = 0;
  return {
    // A correction backwards (rare: a rejected batch) is shown at once, never glided.
    shown: progress < state.shown ? progress : state.shown,
    last: progress,
    at: now,
    speed,
  };
}

/**
 * The position to draw at `now`: the last update carried forward at the measured speed (for
 * at most MAX_LEAD_MS), approached with an exponential ease, so a racer moves steadily
 * between updates instead of jumping every half second. Never ahead of the finish.
 */
export function glideStep(
  state: GlideState,
  now: number,
  frameMs: number,
  easeMs = EASE_MS,
): number {
  const lead = Math.min(MAX_LEAD_MS, Math.max(0, now - state.at));
  const target = Math.min(1, Math.max(state.last, state.last + state.speed * lead));
  return state.shown + (target - state.shown) * (1 - Math.exp(-frameMs / easeMs));
}

/**
 * Drives the CSS variable `--p` (0–1) on the returned element from the racer's live
 * progress, every animation frame while `live`. Nothing re-renders: the track's marker and
 * trail read the variable. Not live (lobby, results) or `still` (reduced motion): the
 * position is set directly.
 */
export function useRacerGlide<T extends HTMLElement>(
  progress: number,
  live: boolean,
  still: boolean,
  /** Sprint closes on the target faster than the usual ease. */
  easeMs = EASE_MS,
) {
  const ref = useRef<T>(null);
  const state = useRef<GlideState>({ shown: progress, last: progress, at: 0, speed: 0 });

  useEffect(() => {
    state.current = observeUpdate(state.current, progress, performance.now());
    if (!live || still) {
      state.current.shown = progress;
      ref.current?.style.setProperty("--p", progress.toFixed(4));
    }
  }, [progress, live, still]);

  useEffect(() => {
    const element = ref.current;
    if (!element || !live || still) return;
    let frame = 0;
    let previous = performance.now();
    const tick = (now: number) => {
      const frameMs = Math.min(64, now - previous);
      previous = now;
      const shown = glideStep(state.current, now, frameMs, easeMs);
      state.current.shown = shown;
      element.style.setProperty("--p", shown.toFixed(4));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [live, still, easeMs]);

  return ref;
}
