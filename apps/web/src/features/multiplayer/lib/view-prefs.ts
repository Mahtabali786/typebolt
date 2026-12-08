"use client";

import { useSyncExternalStore } from "react";

/**
 * Small per-device race view choices (track layout, racer cursors). Kept in localStorage
 * when it is available, and in memory for the page otherwise (private windows).
 */
function storedChoice<T extends string>(key: string, values: readonly T[], fallback: T) {
  const listeners = new Set<() => void>();
  let memory = fallback;

  const read = (): T => {
    try {
      const stored = window.localStorage.getItem(key);
      return values.find((value) => value === stored) ?? memory;
    } catch {
      return memory;
    }
  };
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    window.addEventListener("storage", listener);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", listener);
    };
  };
  const write = (next: T) => {
    memory = next;
    try {
      window.localStorage.setItem(key, next);
    } catch {
      // Storage refused: `memory` keeps the choice for this page.
    }
    for (const listener of listeners) listener();
  };

  return function useChoice(): [T, (next: T) => void] {
    return [useSyncExternalStore(subscribe, read, () => fallback), write];
  };
}

export type TrackMode = "auto" | "lanes" | "compact";
export const useTrackMode = storedChoice<TrackMode>(
  "typinglab:race-track",
  ["auto", "lanes", "compact"],
  "auto",
);

/** Show the closest racers as cursors in the text. */
export const useRacerCursors = storedChoice<"on" | "off">(
  "typinglab:race-cursors",
  ["on", "off"],
  "on",
);

const WIDE_QUERY = "(min-width: 640px)";

function subscribeWide(listener: () => void) {
  const query = window.matchMedia(WIDE_QUERY);
  query.addEventListener("change", listener);
  return () => {
    query.removeEventListener("change", listener);
  };
}

/** Whether the window is wide enough for a lane per racer. */
export function useWideScreen(): boolean {
  return useSyncExternalStore(
    subscribeWide,
    () => window.matchMedia(WIDE_QUERY).matches,
    () => true,
  );
}
