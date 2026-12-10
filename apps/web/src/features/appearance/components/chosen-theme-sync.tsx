"use client";

import { useEffect } from "react";

import { useTypingPreferences } from "@/features/typing/hooks/use-typing-preferences";
import { SIGNED_IN_HINT_KEY } from "@/lib/session-hint";
import { useAppearanceStore } from "@/stores/appearance-store";

/**
 * The theme and accent chosen in the settings (the header's gear, Settings → Typing), on
 * every page: mounted once for the whole app, so a change restyles whatever page is open
 * at once (ThemeSync and AppearanceSync apply it to <html>).
 */
function wasSignedIn(): boolean {
  try {
    return localStorage.getItem(SIGNED_IN_HINT_KEY) === "1";
  } catch {
    return false;
  }
}

export function ChosenThemeSync() {
  const { preferences, ready } = useTypingPreferences();
  const theme = preferences.display.theme;
  const accent = preferences.display.accent;
  useEffect(() => {
    // Signed out (or not known to be signed in): this device's own settings, straight away.
    // Someone who was signed in here waits for their account's settings instead, so the
    // page doesn't flash the device's theme first.
    if (!ready && wasSignedIn()) return;
    useAppearanceStore.getState().setTestTheme({ theme, accent });
  }, [ready, theme, accent]);
  return null;
}
