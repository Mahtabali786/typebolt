"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Fullscreen for the typing test page. Uses the browser's fullscreen where it exists and
 * otherwise just hides the page around the test. Either way `data-test-fullscreen` is on
 * <html> while it is on, which the page's CSS uses to drop the header.
 */
export function useFullscreen() {
  const [full, setFull] = useState(false);
  const fullRef = useRef(full);
  useEffect(() => {
    fullRef.current = full;
  }, [full]);

  useEffect(() => {
    const onChange = () => {
      setFull(document.fullscreenElement !== null);
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.toggleAttribute("data-test-fullscreen", full);
    return () => {
      root.removeAttribute("data-test-fullscreen");
    };
  }, [full]);

  // Leaving the page leaves fullscreen too.
  useEffect(
    () => () => {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    },
    [],
  );

  const toggle = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
      return;
    }
    // Already in the page-only version (no browser fullscreen): leave it.
    if (fullRef.current || !document.fullscreenEnabled) {
      setFull(!fullRef.current);
      return;
    }
    // Some embedded browsers refuse, or never answer: hide the page around the test instead.
    let settled = false;
    const fallback = setTimeout(() => {
      if (!settled) setFull(true);
    }, 600);
    document.documentElement
      .requestFullscreen({ navigationUI: "hide" })
      .then(() => {
        settled = true;
        clearTimeout(fallback);
      })
      .catch(() => {
        settled = true;
        clearTimeout(fallback);
        setFull(true);
      });
  }, []);

  return { full, toggle };
}
