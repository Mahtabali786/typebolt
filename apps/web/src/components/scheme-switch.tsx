"use client";

import type { TypingTheme } from "@typinglab/shared";

import { useTypingPreferences } from "@/features/typing/hooks/use-typing-preferences";

import { Icon } from "./icon";

/** The theme left behind by the last switch, so switching back returns to it, not to a default. */
let previous: TypingTheme | null = null;

/** One button between a light and a dark theme; the settings panel has all the others. */
export function SchemeSwitch() {
  const { preferences, update } = useTypingPreferences();
  return (
    <button
      type="button"
      aria-label="Switch between light and dark"
      title="Switch between light and dark"
      onClick={() => {
        // What the page shows now: "Site default" follows the device.
        const dark = document.documentElement.classList.contains("dark");
        const next = previous ?? (dark ? "light" : "simple");
        previous = preferences.display.theme;
        update({ display: { theme: next } });
      }}
      className="flex size-9 items-center justify-center rounded-full border border-border bg-surface text-fg-muted transition-colors hover:border-accent hover:text-accent"
    >
      <Icon name="moon" className="size-4 dark:hidden" />
      <Icon name="sun" className="hidden size-4 dark:block" />
    </button>
  );
}
