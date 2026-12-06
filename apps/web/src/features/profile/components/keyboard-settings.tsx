"use client";

import {
  KEYBOARD_LAYOUTS,
  type BoardMode,
  type KeyboardLayout,
  type UpdateUserSettingsRequest,
  type UserSettings,
} from "@typinglab/shared";

import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select";
import { Toggle } from "@/components/ui/toggle";

import { useSettings, useUpdateSettings } from "../api";
import { AutoSavePage } from "./auto-save-page";
import { SettingRow, SettingsSection } from "./settings-ui";

const LAYOUT_LABELS: Record<KeyboardLayout, string> = {
  "qwerty-us": "QWERTY (US)",
  "qwerty-uk": "QWERTY (UK)",
  "qwertz-de": "QWERTZ (German)",
  "azerty-fr": "AZERTY (French)",
  dvorak: "Dvorak",
  colemak: "Colemak",
};
const LAYOUTS = KEYBOARD_LAYOUTS.map((layout) => ({ value: layout, label: LAYOUT_LABELS[layout] }));
const BOARD_MODES: readonly { value: BoardMode; label: string }[] = [
  { value: "GUIDE", label: "Guide" },
  { value: "HEAT", label: "Heat" },
  { value: "MINIMAL", label: "Minimal" },
  { value: "OFF", label: "Off" },
];

export function KeyboardSettings() {
  return (
    <AutoSavePage<UserSettings, UpdateUserSettingsRequest>
      title="Keyboard"
      description="Your physical layout and the on-screen Grid Board."
      query={useSettings()}
      mutation={useUpdateSettings()}
    >
      {(settings, save) => (
        <SettingsSection title="Keyboard">
          <SettingRow
            label="Layout"
            description="Labels the Grid Board; scoring works with any layout."
          >
            <Select
              aria-label="Keyboard layout"
              value={settings.keyboardLayout}
              options={LAYOUTS}
              onChange={(keyboardLayout) => {
                save({ keyboardLayout });
              }}
            />
          </SettingRow>
          <SettingRow label="Grid Board mode" description="Shown below the test.">
            <SegmentedControl
              label="Grid Board mode"
              options={BOARD_MODES}
              value={settings.boardMode}
              onChange={(boardMode) => {
                save({ boardMode });
              }}
            />
          </SettingRow>
          <SettingRow label="Sound on keypress">
            <Toggle
              label="Sound on keypress"
              checked={settings.soundOnKeypress}
              onChange={(soundOnKeypress) => {
                save({ soundOnKeypress });
              }}
            />
          </SettingRow>
        </SettingsSection>
      )}
    </AutoSavePage>
  );
}
