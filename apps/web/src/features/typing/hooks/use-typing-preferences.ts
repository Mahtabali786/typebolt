"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";

import { useAuth } from "@/features/auth/api";
import { useSettings, useUpdateSettings } from "@/features/profile/api";
import type { SoundSettings } from "@/features/typing/lib/sound/settings";
import {
  useTestPreferencesStore,
  type DeviceSoundSettings,
  type GuestTypingPatch,
  type GuestTypingSettings,
} from "@/stores/test-preferences-store";

export type TypingPreferences = GuestTypingSettings & DeviceSoundSettings;
/** A change to some preferences; `display` may change a few of its fields. */
export type TypingPreferencesPatch = GuestTypingPatch & { sound?: Partial<SoundSettings> };

/**
 * One source of typing preferences for the test screen. Signed in: account settings
 * (shared across devices, also editable under Settings → Typing). Signed out: this
 * browser's stored choices. The keyboard sounds are always per device.
 */
export function useTypingPreferences(): {
  preferences: TypingPreferences;
  update: (patch: TypingPreferencesPatch) => void;
  ready: boolean;
} {
  const { isAuthenticated, isLoading } = useAuth();
  const settings = useSettings({ enabled: isAuthenticated });
  const updateSettings = useUpdateSettings();
  const guest = useTestPreferencesStore((state) => state.guest);
  const device = useTestPreferencesStore((state) => state.device);
  const setGuest = useTestPreferencesStore((state) => state.setGuest);
  const setDevice = useTestPreferencesStore((state) => state.setDevice);

  const account = isAuthenticated ? settings.data : undefined;
  // Stable between renders unless a setting changes: the whole test re-renders with the
  // clock and every keystroke, and memoised parts compare these by identity.
  const preferences = useMemo<TypingPreferences>(() => {
    const shared: GuestTypingSettings = account
      ? {
          caretStyle: account.caretStyle,
          smoothCaret: account.smoothCaret,
          boardMode: account.boardMode,
          keyboardLayout: account.keyboardLayout,
          stopOnError: account.stopOnError,
          quickRestart: account.quickRestart,
          hideUiWhileTyping: account.hideUiWhileTyping,
          soundOnKeypress: account.soundOnKeypress,
          display: account.display,
        }
      : guest;
    return { ...shared, ...device };
  }, [account, guest, device]);

  // One function for the component's lifetime, reading the latest state when called.
  const latest = useRef({ account, mutate: updateSettings.mutate, setGuest, setDevice });
  useEffect(() => {
    latest.current = { account, mutate: updateSettings.mutate, setGuest, setDevice };
  });
  const update = useCallback((patch: TypingPreferencesPatch) => {
    const { sound, ...rest } = patch;
    const current = latest.current;
    if (sound) current.setDevice({ sound });
    if (Object.keys(rest).length === 0) return;
    if (current.account) current.mutate(rest);
    else current.setGuest(rest);
  }, []);

  return {
    preferences,
    update,
    ready: !isLoading && (!isAuthenticated || settings.data !== undefined || settings.isError),
  };
}
