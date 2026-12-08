"use client";

import { useAuth } from "@/features/auth/api";
import { useSettings, useUpdateSettings } from "@/features/profile/api";
import {
  useTestPreferencesStore,
  type DeviceSoundSettings,
  type GuestTypingPatch,
  type GuestTypingSettings,
} from "@/stores/test-preferences-store";

export type TypingPreferences = GuestTypingSettings & DeviceSoundSettings;
/** A change to some preferences; `display` may change a few of its fields. */
export type TypingPreferencesPatch = GuestTypingPatch & Partial<DeviceSoundSettings>;

/**
 * One source of typing preferences for the test screen. Signed in: account settings
 * (shared across devices, also editable under Settings → Typing). Signed out: this
 * browser's stored choices. Sound style and volume are always per device.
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

  const update = (patch: TypingPreferencesPatch) => {
    const { soundStyle, soundVolume, errorSound, ...rest } = patch;
    const devicePatch = Object.fromEntries(
      Object.entries({ soundStyle, soundVolume, errorSound }).filter(
        ([, value]) => value !== undefined,
      ),
    ) as Partial<DeviceSoundSettings>;
    if (Object.keys(devicePatch).length > 0) setDevice(devicePatch);
    if (Object.keys(rest).length === 0) return;
    if (account) updateSettings.mutate(rest);
    else setGuest(rest);
  };

  return {
    preferences: { ...shared, ...device },
    update,
    ready: !isLoading && (!isAuthenticated || settings.data !== undefined || settings.isError),
  };
}
