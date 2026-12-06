"use client";

import {
  LANGUAGES,
  TIME_PRESETS_SECONDS,
  type CaretStyle,
  type TestMode,
  type TextSize,
  type UpdateUserSettingsRequest,
  type UserSettings,
} from "@typinglab/shared";

import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select";
import { Toggle } from "@/components/ui/toggle";

import { useSettings, useUpdateSettings } from "../api";
import { AutoSavePage } from "./auto-save-page";
import { SettingRow, SettingsSection } from "./settings-ui";

const MODES: readonly { value: TestMode; label: string }[] = [
  { value: "TIME", label: "Time" },
  { value: "WORDS", label: "Words" },
  { value: "QUOTE", label: "Quote" },
  { value: "CODE", label: "Code" },
];
const DURATIONS = TIME_PRESETS_SECONDS.map((seconds) => ({
  value: String(seconds),
  label: String(seconds),
}));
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
const LANGUAGE_OPTIONS = Object.values(LANGUAGES).map((language) => ({
  value: language.code,
  label: language.name,
}));

export function TypingSettings() {
  return (
    <AutoSavePage<UserSettings, UpdateUserSettingsRequest>
      title="Typing"
      description="Defaults for new tests. Changes apply from your next test."
      query={useSettings()}
      mutation={useUpdateSettings()}
    >
      {(settings, save) => (
        <>
          <SettingsSection title="Test">
            <SettingRow label="Default mode">
              <SegmentedControl
                label="Default mode"
                options={MODES}
                value={settings.defaultMode}
                onChange={(defaultMode) => {
                  save({ defaultMode });
                }}
              />
            </SettingRow>
            <SettingRow label="Default length" description="Seconds, for time tests.">
              <SegmentedControl
                label="Default length"
                options={DURATIONS}
                value={String(settings.defaultDurationSeconds)}
                onChange={(value) => {
                  save({ defaultDurationSeconds: Number(value) });
                }}
              />
            </SettingRow>
            <SettingRow label="Language">
              <Select
                aria-label="Test language"
                value={settings.defaultLanguageCode}
                options={LANGUAGE_OPTIONS}
                onChange={(defaultLanguageCode) => {
                  save({ defaultLanguageCode });
                }}
              />
            </SettingRow>
            <SettingRow label="Quick restart" description="Tab restarts the current test.">
              <Toggle
                label="Quick restart"
                checked={settings.quickRestart}
                onChange={(quickRestart) => {
                  save({ quickRestart });
                }}
              />
            </SettingRow>
            <SettingRow label="Stop on error" description="Fix mistakes before moving on.">
              <Toggle
                label="Stop on error"
                checked={settings.stopOnError}
                onChange={(stopOnError) => {
                  save({ stopOnError });
                }}
              />
            </SettingRow>
            <SettingRow
              label="Hide interface while typing"
              description="Navigation fades after the first keystroke."
            >
              <Toggle
                label="Hide interface while typing"
                checked={settings.hideUiWhileTyping}
                onChange={(hideUiWhileTyping) => {
                  save({ hideUiWhileTyping });
                }}
              />
            </SettingRow>
          </SettingsSection>
          <SettingsSection title="Caret and text">
            <SettingRow label="Caret style">
              <SegmentedControl
                label="Caret style"
                options={CARETS}
                value={settings.caretStyle}
                onChange={(caretStyle) => {
                  save({ caretStyle });
                }}
              />
            </SettingRow>
            <SettingRow label="Smooth caret" description="Glides between letters.">
              <Toggle
                label="Smooth caret"
                checked={settings.smoothCaret}
                onChange={(smoothCaret) => {
                  save({ smoothCaret });
                }}
              />
            </SettingRow>
            <SettingRow label="Text size">
              <SegmentedControl
                label="Text size"
                options={SIZES}
                value={settings.textSize}
                onChange={(textSize) => {
                  save({ textSize });
                }}
              />
            </SettingRow>
          </SettingsSection>
        </>
      )}
    </AutoSavePage>
  );
}
