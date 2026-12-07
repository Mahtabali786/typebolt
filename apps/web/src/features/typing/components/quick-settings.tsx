"use client";

import {
  KEYBOARD_LAYOUTS,
  type BoardMode,
  type CaretStyle,
  type KeyboardLayout,
  type TextSize,
} from "@typinglab/shared";
import { useEffect, useRef, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select";
import { Toggle } from "@/components/ui/toggle";

import type { TypingPreferences } from "../hooks/use-typing-preferences";
import { playKeySound, SOUND_STYLES, type SoundStyle } from "../lib/sound";

const CARETS: readonly { value: CaretStyle; label: string }[] = [
  { value: "UNDERLINE", label: "Underline" },
  { value: "BAR", label: "Bar" },
  { value: "BLOCK", label: "Block" },
];
const SIZES: readonly { value: TextSize; label: string }[] = [
  { value: "SMALL", label: "S" },
  { value: "MEDIUM", label: "M" },
  { value: "LARGE", label: "L" },
];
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
const SOUND_LABEL: Record<SoundStyle, string> = {
  click: "Click",
  soft: "Soft",
  typewriter: "Typewriter",
};

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3">
      <div>
        <p className="text-sm font-medium">{label}</p>
        {hint && <p className="text-xs text-fg-muted">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

export interface QuickSettingsProps {
  open: boolean;
  onClose: () => void;
  preferences: TypingPreferences;
  update: (patch: Partial<TypingPreferences>) => void;
  signedIn: boolean;
}

/** Test settings in a modal dialog (Esc). Native <dialog> provides focus trapping and Esc to close. */
export function QuickSettings({
  open,
  onClose,
  preferences,
  update,
  signedIn,
}: QuickSettingsProps) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialog.current) onClose(); // click on the backdrop
      }}
      aria-labelledby="quick-settings-title"
      className="m-auto w-[min(34rem,calc(100vw-2rem))] rounded-2xl border border-border bg-surface p-0 text-fg shadow-2xl backdrop:bg-black/40"
    >
      <div className="max-h-[80vh] overflow-y-auto px-6 py-5">
        <div className="flex items-center justify-between">
          <h2 id="quick-settings-title" className="text-lg font-semibold">
            Test settings
          </h2>
          <Button
            variant="ghost"
            className="h-8 px-2"
            onClick={onClose}
            aria-label="Close settings"
          >
            Esc
          </Button>
        </div>
        <p className="mt-1 text-xs text-fg-muted">
          {signedIn
            ? "Saved to your account and used on every device. Sound style and volume stay on this device."
            : "Saved in this browser. Sign in to keep them on every device."}
        </p>

        <div className="mt-3 divide-y divide-border">
          <Row label="Caret">
            <SegmentedControl
              label="Caret style"
              options={CARETS}
              value={preferences.caretStyle}
              onChange={(caretStyle) => {
                update({ caretStyle });
              }}
            />
          </Row>
          <Row label="Text size">
            <SegmentedControl
              label="Text size"
              options={SIZES}
              value={preferences.textSize}
              onChange={(textSize) => {
                update({ textSize });
              }}
            />
          </Row>
          <Row label="Grid Board" hint="Guide shows the next key and finger.">
            <SegmentedControl
              label="Grid Board mode"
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
          <Row label="Hide interface while typing">
            <Toggle
              label="Hide interface while typing"
              checked={preferences.hideUiWhileTyping}
              onChange={(hideUiWhileTyping) => {
                update({ hideUiWhileTyping });
              }}
            />
          </Row>
          <Row label="Sound on keypress">
            <Toggle
              label="Sound on keypress"
              checked={preferences.soundOnKeypress}
              onChange={(soundOnKeypress) => {
                update({ soundOnKeypress });
              }}
            />
          </Row>
          {preferences.soundOnKeypress && (
            <>
              <Row label="Sound">
                <div className="flex items-center gap-2">
                  <SegmentedControl
                    label="Sound style"
                    options={SOUND_STYLES.map((style) => ({
                      value: style,
                      label: SOUND_LABEL[style],
                    }))}
                    value={preferences.soundStyle}
                    onChange={(soundStyle) => {
                      update({ soundStyle });
                      playKeySound(false, {
                        style: soundStyle,
                        volume: preferences.soundVolume,
                        errorSound: false,
                      });
                    }}
                  />
                </div>
              </Row>
              <Row label="Volume">
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  aria-label="Sound volume"
                  value={preferences.soundVolume}
                  onChange={(event) => {
                    update({ soundVolume: Number(event.target.value) });
                  }}
                  onPointerUp={() => {
                    playKeySound(false, {
                      style: preferences.soundStyle,
                      volume: preferences.soundVolume,
                      errorSound: false,
                    });
                  }}
                  className="w-40 accent-(--color-accent)"
                />
              </Row>
              <Row label="Error sound" hint="A lower tone when you make a mistake.">
                <Toggle
                  label="Error sound"
                  checked={preferences.errorSound}
                  onChange={(errorSound) => {
                    update({ errorSound });
                  }}
                />
              </Row>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}
