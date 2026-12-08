import {
  DEFAULT_TEST_SETUP,
  DEFAULT_TYPING_DISPLAY,
  normalizeSetup,
  testSetupSchema,
  typingDisplaySchema,
  type BoardMode,
  type CaretStyle,
  type KeyboardLayout,
  type TestSetup,
  type TypingDisplay,
} from "@typinglab/shared";
import { create } from "zustand";
import { persist } from "zustand/middleware";

import type { SoundStyle } from "@/features/typing/lib/sound";

/** Typing preferences that account settings also store (used here for signed-out visitors). */
export interface GuestTypingSettings {
  caretStyle: CaretStyle;
  smoothCaret: boolean;
  boardMode: BoardMode;
  keyboardLayout: KeyboardLayout;
  stopOnError: boolean;
  quickRestart: boolean;
  hideUiWhileTyping: boolean;
  soundOnKeypress: boolean;
  /** Look and motion of the test (theme, font, text layout, motion, live stats). */
  display: TypingDisplay;
}

/** A change to guest settings; `display` may change a few of its fields. */
export type GuestTypingPatch = Partial<Omit<GuestTypingSettings, "display">> & {
  display?: Partial<TypingDisplay>;
};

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
  setGuest: (patch: GuestTypingPatch) => void;
  setDevice: (patch: Partial<DeviceSoundSettings>) => void;
}

export const DEFAULT_GUEST_SETTINGS: GuestTypingSettings = {
  caretStyle: "UNDERLINE",
  smoothCaret: true,
  boardMode: "GUIDE",
  keyboardLayout: "qwerty-us",
  stopOnError: false,
  quickRestart: true,
  hideUiWhileTyping: true,
  soundOnKeypress: false,
  display: DEFAULT_TYPING_DISPLAY,
};

/** Version 1 stored three text sizes; the font-size slider replaced them. */
const LEGACY_TEXT_SIZE: Record<string, number> = { SMALL: 20, MEDIUM: 24, LARGE: 30 };

export const useTestPreferencesStore = create<TestPreferencesState>()(
  persist(
    (set) => ({
      setup: DEFAULT_TEST_SETUP,
      guest: DEFAULT_GUEST_SETTINGS,
      device: { soundStyle: "click", soundVolume: 0.5, errorSound: true },
      setSetup: (patch) => {
        set((state) => ({ setup: normalizeSetup({ ...state.setup, ...patch }) }));
      },
      setGuest: ({ display, ...patch }) => {
        set((state) => ({
          guest: { ...state.guest, ...patch, display: { ...state.guest.display, ...display } },
        }));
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
        const { textSize, ...guest } = (stored.guest ?? {}) as Partial<GuestTypingSettings> & {
          textSize?: string;
        };
        const legacySize = textSize === undefined ? undefined : LEGACY_TEXT_SIZE[textSize];
        return {
          ...current,
          ...stored,
          setup: setup.success ? normalizeSetup(setup.data) : current.setup,
          // Stored display settings are repaired field by field, never trusted.
          guest: {
            ...current.guest,
            ...guest,
            display: typingDisplaySchema.parse({
              ...(legacySize !== undefined && { fontSize: legacySize }),
              ...guest.display,
            }),
          },
          device: { ...current.device, ...stored.device },
        };
      },
    },
  ),
);
