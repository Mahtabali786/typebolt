"use client";

import { usePreferencesStore, type Theme } from "@/stores/preferences-store";

import { SegmentedControl } from "./ui/segmented-control";

const OPTIONS: readonly { value: Theme; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];

export function ThemeToggle() {
  const theme = usePreferencesStore((state) => state.theme);
  const setTheme = usePreferencesStore((state) => state.setTheme);
  return <SegmentedControl label="Theme" options={OPTIONS} value={theme} onChange={setTheme} />;
}
