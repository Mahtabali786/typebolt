"use client";

import { DEFAULT_TEST_SETUP } from "@typinglab/shared";

import { useAuth } from "@/features/auth/api";
import { useUpdatePreferences, useUpdateSettings } from "@/features/profile/api";
import { useAppearanceStore } from "@/stores/appearance-store";
import { usePreferencesStore } from "@/stores/preferences-store";
import { DEFAULT_GUEST_SETTINGS, useTestPreferencesStore } from "@/stores/test-preferences-store";

import { DEFAULT_SOUND } from "../lib/sound/settings";

/**
 * Puts the whole site back to how a first visit finds it: theme, test, text, caret, motion,
 * keyboard, sounds and effects, on this device and in the account. Results, profile, privacy
 * and notification choices are not settings of the site's look or test, and stay.
 */
export function useRestoreSettings(): () => void {
  const { isAuthenticated } = useAuth();
  const updateSettings = useUpdateSettings();
  const updatePreferences = useUpdatePreferences();
  return () => {
    const device = useTestPreferencesStore.getState();
    device.setSetup(DEFAULT_TEST_SETUP);
    device.setGuest(DEFAULT_GUEST_SETTINGS);
    device.setDevice({ sound: DEFAULT_SOUND });
    useAppearanceStore.getState().setLightMode("auto");
    usePreferencesStore.getState().setTheme("light");
    if (!isAuthenticated) return;
    updateSettings.mutate({
      ...DEFAULT_GUEST_SETTINGS,
      defaultMode: "TIME",
      defaultDurationSeconds: 30,
      defaultLanguageCode: "en",
    });
    updatePreferences.mutate({ theme: "LIGHT" });
  };
}
