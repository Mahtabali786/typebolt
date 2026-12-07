import {
  DEFAULT_TEST_SETUP,
  normalizeSetup,
  testSetupSchema,
  type BoardMode,
  type CaretStyle,
  type KeyboardLayout,
  type TestSetup,
  type TextSize,
} from "@typinglab/shared";
import { create } from "zustand";
import { persist } from "zustand/middleware";

import type { SoundStyle } from "@/features/typing/lib/sound";

/** Typing preferences that account settings also store (used here for signed-out visitors). */
export interface GuestTypingSettings {
  caretStyle: CaretStyle;
  textSize: TextSize;
  boardMode: BoardMode;
  keyboardLayout: KeyboardLayout;
  stopOnError: boolean;
  quickRestart: boolean;
  hideUiWhileTyping: boolean;
  soundOnKeypress: boolean;
}

/** Device-only preferences: sound character and loudness are about this machine's speakers. */
export interface DeviceSoundSettings {
  soundStyle: SoundStyle;
  soundVolume: number;
  errorSound: boolean;
}

interface TestPreferencesState {
  /** The last test setup, remembered for next time. */
  setup: TestSetup;
  guest: GuestTypingSettings;
  device: DeviceSoundSettings;
  setSetup: (patch: Partial<TestSetup>) => void;
  setGuest: (patch: Partial<GuestTypingSettings>) => void;
  setDevice: (patch: Partial<DeviceSoundSettings>) => void;
}

export const DEFAULT_GUEST_SETTINGS: GuestTypingSettings = {
  caretStyle: "UNDERLINE",
  textSize: "MEDIUM",
  boardMode: "GUIDE",
  keyboardLayout: "qwerty-us",
  stopOnError: false,
  quickRestart: true,
  hideUiWhileTyping: true,
  soundOnKeypress: false,
};

export const useTestPreferencesStore = create<TestPreferencesState>()(
  persist(
    (set) => ({
      setup: DEFAULT_TEST_SETUP,
      guest: DEFAULT_GUEST_SETTINGS,
      device: { soundStyle: "click", soundVolume: 0.5, errorSound: true },
      setSetup: (patch) => {
        set((state) => ({ setup: normalizeSetup({ ...state.setup, ...patch }) }));
      },
      setGuest: (patch) => {
        set((state) => ({ guest: { ...state.guest, ...patch } }));
      },
      setDevice: (patch) => {
        set((state) => ({ device: { ...state.device, ...patch } }));
      },
    }),
    {
      name: "typinglab:test-preferences",
      version: 1,
      // A stored setup from an older version is re-validated and repaired, never trusted.
      merge: (persisted, current) => {
        const stored = (persisted ?? {}) as Partial<TestPreferencesState>;
        const setup = testSetupSchema.safeParse(stored.setup);
        return {
          ...current,
          ...stored,
          setup: setup.success ? normalizeSetup(setup.data) : current.setup,
          guest: { ...current.guest, ...stored.guest },
          device: { ...current.device, ...stored.device },
        };
      },
    },
  ),
);
