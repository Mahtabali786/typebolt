"use client";

import { useEffect } from "react";

import { usePreferencesStore, type Theme } from "@/stores/preferences-store";

const DARK_QUERY = "(prefers-color-scheme: dark)";

function applyTheme(theme: Theme): void {
  const dark = theme === "dark" || (theme === "system" && matchMedia(DARK_QUERY).matches);
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
}

/**
 * Rehydrates persisted preferences, then keeps the `<html>` class in sync with
 * the chosen theme and, for "system", with the OS setting.
 */
export function ThemeSync() {
  useEffect(() => {
    let stopWatchingSystem: () => void = () => {
      // Nothing to stop until "system" is selected.
    };

    const sync = (theme: Theme) => {
      stopWatchingSystem();
      applyTheme(theme);
      if (theme !== "system") return;
      const media = matchMedia(DARK_QUERY);
      const onChange = () => {
        applyTheme("system");
      };
      media.addEventListener("change", onChange);
      stopWatchingSystem = () => {
        media.removeEventListener("change", onChange);
      };
    };

    const stopHydrationListener = usePreferencesStore.persist.onFinishHydration((state) => {
      sync(state.theme);
    });
    const unsubscribe = usePreferencesStore.subscribe((state, previous) => {
      if (state.theme !== previous.theme) sync(state.theme);
    });
    void usePreferencesStore.persist.rehydrate();

    return () => {
      stopHydrationListener();
      unsubscribe();
      stopWatchingSystem();
    };
  }, []);

  return null;
}

/**
 * Inline script that applies the theme before first paint (avoids a light/dark flash).
 * Dependency-free because it runs before React; reads the same storage key as the store.
 */
export const themeInitScript = `(function(){try{var s=JSON.parse(localStorage.getItem("typinglab:preferences")||"{}");var t=(s.state&&s.state.theme)||"system";var d=t==="dark"||(t==="system"&&matchMedia("${DARK_QUERY}").matches);var e=document.documentElement;e.classList.toggle("dark",d);e.style.colorScheme=d?"dark":"light"}catch(_){}})();`;
