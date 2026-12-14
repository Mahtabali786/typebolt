"use client";

import { useEffect } from "react";

import { useTypingPreferences } from "@/features/typing/hooks/use-typing-preferences";
import { useReducedMotion } from "@/features/typing/lib/motion";
import { switchThemeInstantly } from "@/lib/theme-switch";
import { SLOW_FRAMES_KEY, useAppearanceStore } from "@/stores/appearance-store";

/** A device that should get the light version of everything. */
interface BatteryLike extends EventTarget {
  charging: boolean;
}

function isLowPowered(): boolean {
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  return (
    (nav.hardwareConcurrency > 0 && nav.hardwareConcurrency <= 2) ||
    (nav.deviceMemory !== undefined && nav.deviceMemory <= 2) ||
    nav.connection?.saveData === true
  );
}

/** Readable text on an accent: black or white, whichever contrasts more. */
function inkFor(hex: string): string {
  const channel = (offset: number) => {
    const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
  return luminance > 0.36 ? "#0c0c10" : "#ffffff";
}

/**
 * Keeps the global appearance in step with the player's settings (account, or this
 * browser for visitors) and applies it to the document: the theme (through ThemeSync),
 * the accent, the effect variables, and whether effects may move. Renders nothing.
 */
export function AppearanceSync() {
  const { preferences, ready } = useTypingPreferences();
  const appearance = preferences.display.appearance;
  const systemReduced = useReducedMotion();
  const reduced = systemReduced || preferences.display.reducedMotion;

  // The last appearance this browser used, first (the pre-paint script showed it already),
  // then the device check and page visibility.
  useEffect(() => {
    void useAppearanceStore.persist.rehydrate();
    const store = useAppearanceStore.getState();
    store.setLightSignals({
      weakDevice: isLowPowered(),
      // Frames dropped earlier in this tab's session still count after a reload.
      slowFrames: sessionStorage.getItem(SLOW_FRAMES_KEY) === "1",
    });
    // On battery, laptops cap their processor: auto light mode follows the charger.
    let battery: BatteryLike | null = null;
    const onCharging = () => {
      if (battery) useAppearanceStore.getState().setLightSignals({ onBattery: !battery.charging });
    };
    const nav = navigator as Navigator & { getBattery?: () => Promise<BatteryLike> };
    void nav
      .getBattery?.()
      .then((found) => {
        battery = found;
        onCharging();
        found.addEventListener("chargingchange", onCharging);
      })
      .catch(() => undefined);
    const root = document.documentElement;
    const onVisibility = () => {
      root.toggleAttribute("data-page-hidden", document.hidden);
    };
    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      battery?.removeEventListener("chargingchange", onCharging);
    };
  }, []);

  // The settings, once loaded, are the truth.
  useEffect(() => {
    if (!ready) return;
    const store = useAppearanceStore.getState();
    if (JSON.stringify(store.appearance) !== JSON.stringify(appearance)) {
      store.setAppearance(appearance);
    }
  }, [ready, appearance]);

  useEffect(() => {
    useAppearanceStore.getState().setStill(reduced);
  }, [reduced]);

  // Variables and accent on <html>, whenever the appearance changes.
  useEffect(() => {
    const apply = () => {
      const { appearance: current, testTheme } = useAppearanceStore.getState();
      const style = document.documentElement.style;
      style.setProperty("--fx-speed", String(current.speed / 100));
      style.setProperty("--fx-intensity", String(current.intensity / 100));
      style.setProperty("--fx-opacity", String(current.backgroundOpacity / 100));
      // The chosen accent wins everywhere; a chosen theme brings its own accent.
      const accent =
        testTheme.theme === "app" ? (testTheme.accent ?? current.accent) : testTheme.accent;
      if (accent) {
        style.setProperty("--tl-accent", accent);
        style.setProperty("--tl-accent-fg", inkFor(accent));
        style.setProperty(
          "--tl-accent-soft",
          `color-mix(in srgb, ${accent} 14%, var(--tl-surface))`,
        );
      } else {
        style.removeProperty("--tl-accent");
        style.removeProperty("--tl-accent-fg");
        style.removeProperty("--tl-accent-soft");
      }
    };
    apply();
    return useAppearanceStore.subscribe((state, previous) => {
      if (state.appearance !== previous.appearance || state.testTheme !== previous.testTheme) {
        // A new accent restyles every control at once, like a new theme (no half-faded mix).
        switchThemeInstantly(apply);
      }
    });
  }, []);

  return null;
}
