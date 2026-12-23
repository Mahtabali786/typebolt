import { useEffect, useSyncExternalStore } from "react";

import { lessonsLoaded, loadLessons, onLessonsLoaded } from "../lib/lessons";

/**
 * Loads the translated lessons once the browser is idle, and re-renders the caller when they
 * are in, so `lessonsFor` and `lessonOf` answer for every language.
 */
export function useLessons(): void {
  useSyncExternalStore(onLessonsLoaded, lessonsLoaded, () => false);
  useEffect(() => {
    if (lessonsLoaded()) return;
    const load = () => void loadLessons();
    // Safari has no requestIdleCallback.
    if (typeof window.requestIdleCallback !== "function") {
      const timer = setTimeout(load, 1500);
      return () => {
        clearTimeout(timer);
      };
    }
    const idle = window.requestIdleCallback(load, { timeout: 3000 });
    return () => {
      window.cancelIdleCallback(idle);
    };
  }, []);
}
