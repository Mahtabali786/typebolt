"use client";

import { APP_THEME_SCHEME } from "@typinglab/shared";
import { useEffect } from "react";

import { TYPING_THEME_SCHEME } from "@/features/typing/lib/themes";
import { switchThemeInstantly } from "@/lib/theme-switch";
import {
  APPEARANCE_STORAGE_KEY,
  DEFAULT_TEST_THEME,
  useAppearanceStore,
} from "@/stores/appearance-store";
import {
  PREFERENCES_STORAGE_KEY,
  usePreferencesStore,
  type Theme,
} from "@/stores/preferences-store";

const DARK_QUERY = "(prefers-color-scheme: dark)";

/**
 * Light or dark, and the theme. The theme chosen in the settings (a test theme other than
 * "Site default") is the whole app's theme, on every page. Otherwise a named site theme
 * (Settings → Appearance) decides light or dark itself, and the default theme follows the
 * Light/Dark/System choice.
 */
function applyTheme(theme: Theme): void {
  switchThemeInstantly(() => {
    applyThemeNow(theme);
  });
}

function applyThemeNow(theme: Theme): void {
  const { appearance, testTheme } = useAppearanceStore.getState();
  const appTheme = appearance.theme;
  const pageTheme = testTheme.theme !== "app" ? testTheme.theme : null;
  const root = document.documentElement;
  const dark = pageTheme
    ? TYPING_THEME_SCHEME[pageTheme] === "dark"
    : appTheme !== "default"
      ? APP_THEME_SCHEME[appTheme] === "dark"
      : theme === "dark" || (theme === "system" && matchMedia(DARK_QUERY).matches);
  root.classList.toggle("dark", dark);
  root.style.colorScheme = dark ? "dark" : "light";
  if (appTheme === "default") delete root.dataset.appTheme;
  else root.dataset.appTheme = appTheme;
  if (pageTheme) root.dataset.typingTheme = pageTheme;
  else delete root.dataset.typingTheme;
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
    const unsubscribeAppearance = useAppearanceStore.subscribe((state, previous) => {
      if (
        state.appearance.theme !== previous.appearance.theme ||
        state.testTheme.theme !== previous.testTheme.theme
      ) {
        sync(usePreferencesStore.getState().theme);
      }
    });
    void usePreferencesStore.persist.rehydrate();

    return () => {
      stopHydrationListener();
      unsubscribe();
      unsubscribeAppearance();
      stopWatchingSystem();
    };
  }, []);

  return null;
}

const SCHEMES = JSON.stringify(APP_THEME_SCHEME);
const TEST_SCHEMES = JSON.stringify(TYPING_THEME_SCHEME);

/**
 * Inline script that applies the theme before first paint (avoids a light/dark flash, and a
 * flash of the default theme before the appearance settings load, and of the site theme before the chosen theme). Dependency-free because
 * it runs before React; reads the same storage keys as the stores.
 */
export const themeInitScript = `(function(){try{var e=document.documentElement;var s=JSON.parse(localStorage.getItem("${PREFERENCES_STORAGE_KEY}")||"{}");var t=(s.state&&s.state.theme)||"light";var d=t==="dark"||(t==="system"&&matchMedia("${DARK_QUERY}").matches);var a=JSON.parse(localStorage.getItem("${APPEARANCE_STORAGE_KEY}")||"{}");var p=(a.state&&a.state.appearance)||{};var m=${SCHEMES};if(p.theme&&m[p.theme]){e.dataset.appTheme=p.theme;d=m[p.theme]==="dark"}var c=p.accent;var q=(a.state&&a.state.testTheme)||${JSON.stringify(DEFAULT_TEST_THEME)};var n=${TEST_SCHEMES};if(n[q.theme]){e.dataset.typingTheme=q.theme;d=n[q.theme]==="dark";c=null}if(q.accent)c=q.accent;if(typeof c==="string"&&/^#[0-9a-f]{6}$/i.test(c)){e.style.setProperty("--tl-accent",c)}e.classList.toggle("dark",d);e.style.colorScheme=d?"dark":"light"}catch(_){}})();`;
