import {
  appearanceSchema,
  DEFAULT_APPEARANCE,
  DEFAULT_TYPING_DISPLAY,
  TYPING_THEMES,
  type Appearance,
  type TypingTheme,
} from "@typinglab/shared";
import { create } from "zustand";
import { persist } from "zustand/middleware";

/** Must match the key read by the pre-paint script (`appearanceInitScript`). */
export const APPEARANCE_STORAGE_KEY = "typinglab:appearance";

/** The typing test's own theme and accent (Settings → Typing → Theme). */
export interface TestTheme {
  theme: TypingTheme;
  accent: string | null;
}

/** A first visit: the default theme from the first paint, with no flash of another before it. */
export const DEFAULT_TEST_THEME: TestTheme = {
  theme: DEFAULT_TYPING_DISPLAY.theme,
  accent: DEFAULT_TYPING_DISPLAY.accent,
};

function repairTestTheme(value: unknown): TestTheme {
  if (value === undefined) return DEFAULT_TEST_THEME;
  const raw = (value ?? {}) as Partial<Record<keyof TestTheme, unknown>>;
  return {
    theme: TYPING_THEMES.includes(raw.theme as TypingTheme) ? (raw.theme as TypingTheme) : "app",
    accent:
      typeof raw.accent === "string" && /^#[0-9a-f]{6}$/i.test(raw.accent) ? raw.accent : null,
  };
}

/**
 * Light mode (per device): the cheap version of every effect, so typing stays smooth on a
 * slow or throttled machine. "auto" turns it on by itself (see `LightSignals`).
 */
export type LightMode = "auto" | "on" | "off";
/** Set for this tab's session when typing dropped frames (auto light mode stays on). */
export const SLOW_FRAMES_KEY = "typinglab:slow-frames";
export const LIGHT_MODES: readonly LightMode[] = ["auto", "on", "off"];

/** What auto light mode watches. Any one of them turns it on. */
export interface LightSignals {
  /** Few cores, little memory, or the browser asking to save data. */
  weakDevice: boolean;
  /** Running on battery (laptops slow their processor down to save power). */
  onBattery: boolean;
  /** Frames dropped while typing in this session (the machine can't keep up). */
  slowFrames: boolean;
}

function isLight(mode: LightMode, signals: LightSignals): boolean {
  if (mode !== "auto") return mode === "on";
  return signals.weakDevice || signals.onBattery || signals.slowFrames;
}

interface AppearanceState {
  /** The player's appearance, mirrored from their settings (account or this browser). */
  appearance: Appearance;
  /** Effects hold still: reduced motion (setting or system) or a low-powered device. */
  still: boolean;
  /**
   * Light mode is on (set, or auto and a signal fired): canvas scenes fall back to their
   * light CSS versions, effects hold still, typing particles and drawn hands are off.
   */
  lowPower: boolean;
  /** The light mode setting for this device. */
  lightMode: LightMode;
  lightSignals: LightSignals;
  /**
   * The typing test's theme, last seen. Persisted so the pre-paint script can show it on
   * the test page before anything loads.
   */
  testTheme: TestTheme;
  /**
   * The test page is open: the whole page (and the background) takes the test's theme, so
   * the test and everything around it always match.
   */
  testPage: boolean;
  setAppearance: (appearance: Appearance) => void;
  setStill: (still: boolean) => void;
  setLightMode: (lightMode: LightMode) => void;
  setLightSignals: (patch: Partial<LightSignals>) => void;
  setTestTheme: (testTheme: TestTheme) => void;
  setTestPage: (testPage: boolean) => void;
}

/**
 * The one global source for appearance at runtime. Components select the slice they use,
 * so a change re-renders only them. Only the appearance and the test theme are persisted (for the pre-paint
 * script, so the right theme shows before the settings load).
 */
export const useAppearanceStore = create<AppearanceState>()(
  persist(
    (set) => ({
      appearance: DEFAULT_APPEARANCE,
      still: false,
      lowPower: false,
      lightMode: "auto",
      lightSignals: { weakDevice: false, onBattery: false, slowFrames: false },
      testTheme: DEFAULT_TEST_THEME,
      testPage: false,
      setAppearance: (appearance) => {
        set({ appearance });
      },
      setStill: (still) => {
        set({ still });
      },
      setLightMode: (lightMode) => {
        set((state) => ({ lightMode, lowPower: isLight(lightMode, state.lightSignals) }));
      },
      setLightSignals: (patch) => {
        set((state) => {
          const lightSignals = { ...state.lightSignals, ...patch };
          const lowPower = isLight(state.lightMode, lightSignals);
          const same = (Object.keys(patch) as (keyof LightSignals)[]).every(
            (key) => state.lightSignals[key] === lightSignals[key],
          );
          return same && lowPower === state.lowPower ? state : { lightSignals, lowPower };
        });
      },
      setTestTheme: (testTheme) => {
        set((state) =>
          state.testTheme.theme === testTheme.theme && state.testTheme.accent === testTheme.accent
            ? state
            : { testTheme },
        );
      },
      setTestPage: (testPage) => {
        set({ testPage });
      },
    }),
    {
      name: APPEARANCE_STORAGE_KEY,
      version: 1,
      skipHydration: true,
      partialize: (state) => ({
        appearance: state.appearance,
        testTheme: state.testTheme,
        lightMode: state.lightMode,
      }),
      // Stored appearance is repaired field by field, never trusted.
      merge: (persisted, current) => {
        const stored = persisted as
          { appearance?: unknown; testTheme?: unknown; lightMode?: unknown } | undefined;
        const lightMode = LIGHT_MODES.includes(stored?.lightMode as LightMode)
          ? (stored?.lightMode as LightMode)
          : "auto";
        return {
          ...current,
          appearance: appearanceSchema.parse(stored?.appearance),
          testTheme: repairTestTheme(stored?.testTheme),
          lightMode,
          lowPower: isLight(lightMode, current.lightSignals),
        };
      },
    },
  ),
);
