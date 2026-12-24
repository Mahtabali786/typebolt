"use client";

import dynamic from "next/dynamic";
import { useState } from "react";

import { useAuth } from "@/features/auth/api";
import type { SettingsTab } from "@/features/typing/components/quick-settings";
import { useTypingPreferences } from "@/features/typing/hooks/use-typing-preferences";

const load = () => import("./header-settings-panel").then((module) => module.HeaderSettingsPanel);
const HeaderSettingsPanel = dynamic(load, { ssr: false });

/** Fetches the panel ahead of its first use (a pointer on its button). */
const preloadSettings = () => {
  void load().catch(() => undefined);
};

/**
 * The settings button (theme, font, caret, race, sound…) on every page, in the site header.
 * The typing test puts its own button in the same place, and this one then steps aside
 * (see the header's toolbar slot).
 */
export function HeaderSettings() {
  const { preferences, update } = useTypingPreferences();
  const { isAuthenticated } = useAuth();
  const [tab, setTab] = useState<SettingsTab | null>(null);
  // Downloaded the first time it opens, and kept from then on so it can close gracefully.
  const [used, setUsed] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label="Settings"
        title="Settings"
        onPointerEnter={preloadSettings}
        onFocus={preloadSettings}
        onClick={() => {
          setUsed(true);
          setTab("theme");
        }}
        className="flex size-8 items-center justify-center rounded-full bg-surface text-fg-muted shadow-sm ring-1 ring-border/60 transition-[color,transform] duration-300 ease-[cubic-bezier(.34,1.56,.64,1)] hover:scale-110 hover:text-accent motion-reduce:transition-none"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 fill-current">
          <path d="M19.4 13a7.6 7.6 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.4 7.4 0 0 0-1.7-1L15 3h-4l-.4 2.7a7.4 7.4 0 0 0-1.7 1l-2.5-1-2 3.5L6.6 11a7.6 7.6 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1c.5.4 1.1.7 1.7 1L11 21h4l.4-2.7c.6-.3 1.2-.6 1.7-1l2.5 1 2-3.5L19.4 13ZM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Z" />
        </svg>
      </button>
      {used && (
        <HeaderSettingsPanel
          tab={tab}
          onTabChange={setTab}
          onClose={() => {
            setTab(null);
          }}
          preferences={preferences}
          update={update}
          signedIn={isAuthenticated}
        />
      )}
    </>
  );
}
