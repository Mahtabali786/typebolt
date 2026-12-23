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

import {
  DEFAULT_SOUND,
  repairSound,
  type SoundSettings,
} from "@/features/typing/lib/sound/settings";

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

/**
 * Device-only preferences: the keyboard sounds are about this machine's speakers (and never
 * follow the visual theme). Turning sound on or off is an account setting (`soundOnKeypress`).
 */
export interface DeviceSoundSettings {
  sound: SoundSettings;
}

interface TestPreferencesState {
  /** The last test setup, remembered for next time. */
  setup: TestSetup;
  guest: GuestTypingSettings;
  device: DeviceSoundSettings;
  /** This browser's best WPM per test configuration (`configKeyFor`), for the pace caret. */
  bests: Record<string, number>;
  /** This browser's best accuracy (percent) per test configuration. */
  accuracyBests: Record<string, number>;
  setSetup: (patch: Partial<TestSetup>) => void;
  setGuest: (patch: GuestTypingPatch) => void;
  recordBest: (configKey: string, wpm: number) => void;
  recordAccuracy: (configKey: string, accuracy: number) => void;
  setDevice: (patch: { sound?: Partial<SoundSettings> }) => void;
}

export const DEFAULT_GUEST_SETTINGS: GuestTypingSettings = {
  caretStyle: "BAR",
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
      device: { sound: DEFAULT_SOUND },
      bests: {},
      accuracyBests: {},
      recordAccuracy: (configKey, accuracy) => {
        set((state) =>
          accuracy > (state.accuracyBests[configKey] ?? 0)
            ? { accuracyBests: { ...state.accuracyBests, [configKey]: accuracy } }
            : state,
        );
      },
      recordBest: (configKey, wpm) => {
        set((state) =>
          wpm > (state.bests[configKey] ?? 0)
            ? { bests: { ...state.bests, [configKey]: wpm } }
            : state,
        );
      },
      setSetup: (patch) => {
        set((state) => ({ setup: normalizeSetup({ ...state.setup, ...patch }) }));
      },
      setGuest: ({ display, ...patch }) => {
        set((state) => ({
          guest: { ...state.guest, ...patch, display: { ...state.guest.display, ...display } },
        }));
      },
      setDevice: (patch) => {
        set((state) => ({
          device: {
            sound: patch.sound ? { ...state.device.sound, ...patch.sound } : state.device.sound,
          },
        }));
      },
    }),
    {
      name: "typinglab:test-preferences",
      version: 7,
      // A browser still on an old default moves to the new one; anything someone chose is
      // kept. Version 2: smaller text (32 → 28 px). Version 3: letter and word spacing
      // (0 → 0.02 em and 0 → 0.15 em). Version 4: the Simple theme without a backdrop
      // pattern, and no keypress sound (Carbon, pattern and sound were the defaults).
      // Version 6: every saved test starts again from the default (easy words, one minute).
      // Landing pages used to overwrite it, so a saved one may never have been chosen.
      // Version 7: the Light theme (Simple was the default).
      migrate: (persisted, version) => {
        const stored = persisted as {
          setup?: unknown;
          guest?: {
            soundOnKeypress?: unknown;
            display?: {
              fontSize?: unknown;
              letterSpacing?: unknown;
              wordSpacing?: unknown;
              theme?: unknown;
              backgroundPattern?: unknown;
            };
          };
        } | null;
        const display = stored?.guest?.display;
        if (display && version < 2 && display.fontSize === 32) display.fontSize = 28;
        if (display && version < 3) {
          if (display.letterSpacing === 0) display.letterSpacing = 0.02;
          if (display.wordSpacing === 0) display.wordSpacing = 0.15;
        }
        if (version < 4) {
          if (display?.theme === "carbon") display.theme = "simple";
          if (display?.backgroundPattern === true) display.backgroundPattern = false;
          if (stored?.guest?.soundOnKeypress === true) stored.guest.soundOnKeypress = false;
        }
        if (version < 7 && display?.theme === "simple") display.theme = "light";
        if (version < 6 && stored) delete stored.setup;
        return persisted as TestPreferencesState;
      },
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
          bests: repairBests(stored.bests),
          accuracyBests: repairBests(stored.accuracyBests),
          // Stored display settings are repaired field by field, never trusted.
          guest: {
            ...current.guest,
            ...guest,
            display: typingDisplaySchema.parse({
              ...(legacySize !== undefined && { fontSize: legacySize }),
              ...guest.display,
            }),
          },
          // Sound settings are repaired too, and the older single-style settings carried over.
          device: {
            sound: repairSound(
              (stored.device as { sound?: unknown } | undefined)?.sound,
              stored.device as Record<string, unknown> | undefined,
            ),
          },
        };
      },
    },
  ),
);

/** Stored bests: only finite, positive numbers survive. */
function repairBests(value: unknown): Record<string, number> {
  if (!value || typeof value !== "object") return {};
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, number] =>
        typeof entry[1] === "number" && Number.isFinite(entry[1]) && entry[1] > 0,
    ),
  );
}
