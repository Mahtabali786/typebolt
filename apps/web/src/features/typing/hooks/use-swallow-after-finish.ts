"use client";

import { useEffect } from "react";

/**
 * The space (or Enter) typed after the last word, or as the clock runs out, lands on the page
 * once the text has gone, and the browser scrolls the freshly shown result away: it looks as
 * if the result is drawn twice. Swallowed for a moment after `done` turns true. Keys aimed at
 * a control (a focused button, a field) still work.
 */
export function useSwallowAfterFinish(done: boolean, forMs = 1500): void {
  useEffect(() => {
    if (!done) return;
    const swallow = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const onPage =
        !target ||
        target === document.body ||
        target === document.documentElement ||
        target.matches("[data-typing-input]");
      if (onPage && (event.key === " " || event.key === "Enter")) event.preventDefault();
    };
    // Capture phase: other key handlers on the page may stop the event before it bubbles.
    window.addEventListener("keydown", swallow, true);
    const stop = window.setTimeout(() => {
      window.removeEventListener("keydown", swallow, true);
    }, forMs);
    return () => {
      clearTimeout(stop);
      window.removeEventListener("keydown", swallow, true);
    };
  }, [done, forMs]);
}
