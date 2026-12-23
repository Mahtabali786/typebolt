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
import { SoundSettingsPanel } from "@/features/typing/components/sound-settings";
import { DEFAULT_SOUND } from "@/features/typing/lib/sound/settings";
import { useTestPreferencesStore } from "@/stores/test-preferences-store";

import { useSettings, useUpdateSettings } from "../api";
import { AutoSavePage } from "./auto-save-page";
import { ResetDefaults } from "./reset-defaults";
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
      description="Your physical layout, the on-screen Grid Board and keyboard sounds."
      query={useSettings()}
      mutation={useUpdateSettings()}
    >
      {(settings, save) => (
        <>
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
          </SettingsSection>
          <SoundSection
            enabled={settings.soundOnKeypress}
            onEnabled={(soundOnKeypress) => {
              save({ soundOnKeypress });
            }}
          />
          <ResetDefaults
            description="The key guide below the test and the default keyboard sounds. Your keyboard layout is kept."
            onReset={() => {
              save({ boardMode: "GUIDE", soundOnKeypress: false });
              useTestPreferencesStore.getState().setDevice({ sound: DEFAULT_SOUND });
            }}
          />
        </>
      )}
    </AutoSavePage>
  );
}

/** Keyboard sounds: on or off with the account, the sounds themselves on this device. */
function SoundSection({
  enabled,
  onEnabled,
}: {
  enabled: boolean;
  onEnabled: (enabled: boolean) => void;
}) {
  const sound = useTestPreferencesStore((state) => state.device.sound);
  const setDevice = useTestPreferencesStore((state) => state.setDevice);
  return (
    <SettingsSection title="Sound">
      {/* The panel is shared with the quick-settings drawer, which pads it itself. */}
      <div className="px-5 pb-5">
        <SoundSettingsPanel
          enabled={enabled}
          onEnabled={onEnabled}
          sound={sound}
          update={(patch) => {
            setDevice({ sound: patch });
          }}
        />
      </div>
    </SettingsSection>
  );
}
