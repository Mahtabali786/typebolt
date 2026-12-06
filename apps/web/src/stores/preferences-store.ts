import { create } from "zustand";
import { persist } from "zustand/middleware";

export const THEMES = ["light", "dark", "system"] as const;
export type Theme = (typeof THEMES)[number];

/** Must match the key read by the pre-hydration script in `app/layout.tsx`. */
export const PREFERENCES_STORAGE_KEY = "typinglab:preferences";

interface PreferencesState {
  theme: Theme;
  setTheme: (theme: Theme) => void;
}

export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      theme: "system",
      setTheme: (theme) => {
        set({ theme });
      },
    }),
    // Rehydrated by <ThemeSync> after mount so server and first client render match.
    { name: PREFERENCES_STORAGE_KEY, version: 1, skipHydration: true },
  ),
);
