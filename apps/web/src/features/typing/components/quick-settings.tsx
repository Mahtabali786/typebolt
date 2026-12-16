"use client";

import { KEYBOARD_LAYOUTS, type BoardMode, type KeyboardLayout } from "@typinglab/shared";
import { gsap } from "gsap";
import {
  memo,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";

import { SegmentedControl } from "@/components/ui/segmented-control";
import {
  LightModeControl,
  useLightModeHint,
} from "@/features/appearance/components/light-mode-setting";
import { Select } from "@/components/ui/select";
import { Toggle } from "@/components/ui/toggle";
import { cx } from "@/lib/cx";
import { useAppearanceStore } from "@/stores/appearance-store";
import { DEFAULT_GUEST_SETTINGS } from "@/stores/test-preferences-store";

import type { TypingPreferences, TypingPreferencesPatch } from "../hooks/use-typing-preferences";
import { useMotion } from "../lib/motion";
import { DEFAULT_SOUND } from "../lib/sound/settings";
import {
  CaretSection,
  FontSection,
  LookRow as Row,
  RaceSection,
  StatsSection,
  ThemeSection,
} from "./look-settings";
import { CelebrationsSection } from "./celebration-settings";
import { MotionSection } from "./motion-settings";
import { SoundSettingsPanel } from "./sound-settings";

export const SETTINGS_TABS = [
  "theme",
  "font",
  "caret",
  "celebrations",
  "motion",
  "race",
  "display",
  "sound",
  "behaviour",
] as const;
export type SettingsTab = (typeof SETTINGS_TABS)[number];

const TAB_LABEL: Record<SettingsTab, string> = {
  theme: "Theme",
  font: "Font",
  caret: "Caret",
  celebrations: "Celebrations",
  motion: "Motion",
  race: "Race",
  display: "Display",
  sound: "Sound",
  behaviour: "Behaviour",
};

const BOARDS: readonly { value: BoardMode; label: string }[] = [
  { value: "GUIDE", label: "Guide" },
  { value: "HEAT", label: "Heat" },
  { value: "MINIMAL", label: "Minimal" },
  { value: "OFF", label: "Off" },
];
const LAYOUT_LABEL: Record<KeyboardLayout, string> = {
  "qwerty-us": "QWERTY (US)",
  "qwerty-uk": "QWERTY (UK)",
  "qwertz-de": "QWERTZ (German)",
  "azerty-fr": "AZERTY (French)",
  dvorak: "Dvorak",
  colemak: "Colemak",
};
export interface QuickSettingsProps {
  /** The open tab, or null when closed. */
  tab: SettingsTab | null;
  onTabChange: (tab: SettingsTab) => void;
  onClose: () => void;
  preferences: TypingPreferences;
  update: (patch: TypingPreferencesPatch) => void;
  signedIn: boolean;
}

/**
 * Test settings in a tabbed pop-up (Esc). Native <dialog> provides focus trapping and Esc
 * to close. It sits inside the test's themed stage, so theme and font choices preview live.
 */
export const QuickSettings = memo(function QuickSettings({
  tab,
  onTabChange,
  onClose,
  preferences,
  update,
  signedIn,
}: QuickSettingsProps) {
  const lightHint = useLightModeHint();
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const motion = useMotion(preferences.display);
  const open = tab !== null;

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      element.showModal();
      if (motion) {
        gsap.fromTo(
          element,
          { y: 24, scale: 0.97, opacity: 0 },
          {
            y: 0,
            scale: 1,
            opacity: 1,
            duration: 0.45,
            ease: motion.enter.ease,
            clearProps: "all",
          },
        );
      }
    }
    if (!open && element.open) element.close();
  }, [open, motion]);

  // Switching tabs slides the new panel in.
  useLayoutEffect(() => {
    if (!tab || !motion || !panel.current) return;
    gsap.fromTo(
      panel.current,
      { x: 14, opacity: 0 },
      { x: 0, opacity: 1, duration: 0.3, ease: "power2.out", clearProps: "transform,opacity" },
    );
  }, [tab, motion]);

  const current = tab ?? "theme";

  // Arrow keys move between tabs (the tab pattern of WAI-ARIA).
  const onTabKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    const index = SETTINGS_TABS.indexOf(current);
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const nextIndex = (index + step + SETTINGS_TABS.length) % SETTINGS_TABS.length;
    const next = SETTINGS_TABS[nextIndex] ?? "theme";
    onTabChange(next);
    tabs.current[nextIndex]?.focus();
  };

  const look = {
    caretStyle: preferences.caretStyle,
    smoothCaret: preferences.smoothCaret,
    display: preferences.display,
  };

  const panels: Record<SettingsTab, ReactNode> = {
    theme: <ThemeSection value={look} update={update} />,
    font: <FontSection value={look} update={update} />,
    caret: <CaretSection value={look} update={update} />,
    celebrations: <CelebrationsSection value={look} update={update} />,
    motion: <MotionSection value={look} update={update} />,
    race: <RaceSection value={look} update={update} />,
    display: (
      <>
        <StatsSection value={look} update={update} />
        <div className="divide-y divide-border border-t border-border">
          <Row label="Light mode" hint={lightHint}>
            <LightModeControl />
          </Row>
          <Row label="Keyboard guide" hint="Guide shows the next key and finger.">
            <SegmentedControl
              label="Keyboard guide mode"
              options={BOARDS}
              value={preferences.boardMode}
              onChange={(boardMode) => {
                update({ boardMode });
              }}
            />
          </Row>
          <Row label="Keyboard layout">
            <Select
              aria-label="Keyboard layout"
              value={preferences.keyboardLayout}
              options={KEYBOARD_LAYOUTS.map((layout) => ({
                value: layout,
                label: LAYOUT_LABEL[layout],
              }))}
              onChange={(keyboardLayout) => {
                update({ keyboardLayout });
              }}
            />
          </Row>
        </div>
      </>
    ),
    sound: (
      <SoundSettingsPanel
        enabled={preferences.soundOnKeypress}
        onEnabled={(soundOnKeypress) => {
          update({ soundOnKeypress });
        }}
        sound={preferences.sound}
        update={(sound) => {
          update({ sound });
        }}
      />
    ),
    behaviour: (
      <div className="divide-y divide-border">
        <Row label="Stop on error" hint="Wrong keys don't advance; fix each mistake to continue.">
          <Toggle
            label="Stop on error"
            checked={preferences.stopOnError}
            onChange={(stopOnError) => {
              update({ stopOnError });
            }}
          />
        </Row>
        <Row label="Quick restart" hint="Tab starts a new test.">
          <Toggle
            label="Quick restart"
            checked={preferences.quickRestart}
            onChange={(quickRestart) => {
              update({ quickRestart });
            }}
          />
        </Row>
        <Row
          label="Focus mode"
          hint="The test's options fade out while you type, leaving the text and live stats. Move the mouse to bring them back."
        >
          <Toggle
            label="Focus mode"
            checked={preferences.hideUiWhileTyping}
            onChange={(hideUiWhileTyping) => {
              update({ hideUiWhileTyping });
            }}
          />
        </Row>
      </div>
    ),
  };

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialog.current) onClose(); // click on the backdrop
      }}
      aria-labelledby="quick-settings-title"
      // A plain dim behind it, no blur: blurring the whole page while the panel animates in
      // re-renders every frame of it and made opening Settings stutter.
      className="m-auto w-[min(44rem,calc(100vw-1.5rem))] rounded-3xl border-0 bg-surface p-0 text-fg shadow-2xl ring-1 ring-border backdrop:bg-black/50"
    >
      <div className="flex max-h-[85vh] flex-col overflow-x-hidden!">
        <div className="px-6 pt-5">
          <div className="flex items-center justify-between">
            <h2 id="quick-settings-title" className="text-lg font-semibold">
              Settings
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close settings"
              className="rounded-full px-3 py-1 text-xs text-fg-muted ring-1 ring-border hover:text-fg"
            >
              Esc
            </button>
          </div>
          <p className="mt-1 text-xs text-fg-muted">
            {signedIn
              ? "Saved to your account and used on every device. Also under Settings → Typing."
              : "Saved in this browser. Sign in to keep them on every device."}
          </p>
          <div
            role="tablist"
            aria-label="Settings sections"
            // Wraps rather than scrolling sideways, so every tab stays in view.
            className="mt-4 flex flex-wrap gap-1 pb-1"
          >
            {SETTINGS_TABS.map((name, index) => {
              const selected = name === current;
              return (
                <button
                  key={name}
                  ref={(element) => {
                    tabs.current[index] = element;
                  }}
                  type="button"
                  role="tab"
                  id={`settings-tab-${name}`}
                  aria-selected={selected}
                  aria-controls="settings-panel"
                  tabIndex={selected ? 0 : -1}
                  onClick={() => {
                    onTabChange(name);
                  }}
                  onKeyDown={onTabKey}
                  className={cx(
                    "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-[background-color,color] duration-200 motion-reduce:transition-none",
                    selected
                      ? "bg-accent text-accent-fg"
                      : "text-fg-muted hover:bg-surface-muted hover:text-fg",
                  )}
                >
                  {TAB_LABEL[name]}
                </button>
              );
            })}
          </div>
        </div>
        <div
          ref={panel}
          id="settings-panel"
          role="tabpanel"
          aria-labelledby={`settings-tab-${current}`}
          // Vertical scrolling only, with room kept for the scrollbar: switching between a
          // short and a long tab never moves the content sideways.
          className="min-w-0 [scrollbar-gutter:stable] overflow-x-hidden overflow-y-auto ps-6 pe-4 pt-3 pb-6"
        >
          {open && panels[current]}
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-border px-6 py-3">
          {open && <ResetDefaults update={update} />}
        </div>
      </div>
    </dialog>
  );
});

/**
 * Puts every setting in this pop-up back to its default (theme, font, caret, motion, display,
 * sound, behaviour and light mode), after a second click to confirm.
 */
function ResetDefaults({ update }: { update: (patch: TypingPreferencesPatch) => void }) {
  const [confirming, setConfirming] = useState(false);
  const setLightMode = useAppearanceStore((state) => state.setLightMode);
  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => {
          setConfirming(true);
        }}
        className="rounded-full px-3.5 py-1.5 text-xs font-medium text-fg-muted ring-1 ring-border hover:text-fg"
      >
        Reset to defaults
      </button>
    );
  }
  return (
    <>
      <span className="mr-auto text-xs text-fg-muted">
        Reset every setting here to its default?
      </span>
      <button
        type="button"
        onClick={() => {
          setConfirming(false);
        }}
        className="rounded-full px-3.5 py-1.5 text-xs font-medium text-fg-muted ring-1 ring-border hover:text-fg"
      >
        Cancel
      </button>
      <button
        type="button"
        onClick={() => {
          const { display, ...rest } = DEFAULT_GUEST_SETTINGS;
          update({ ...rest, display, sound: DEFAULT_SOUND });
          setLightMode("auto");
          setConfirming(false);
        }}
        className="rounded-full bg-accent px-3.5 py-1.5 text-xs font-medium text-accent-fg hover:opacity-90"
      >
        Reset
      </button>
    </>
  );
}
