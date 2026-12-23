"use client";

import {
  DEFAULT_TYPING_DISPLAY,
  LANGUAGES,
  TIME_PRESETS_SECONDS,
  type TestMode,
  type UpdateUserSettingsRequest,
  type UserSettings,
} from "@typinglab/shared";

import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select";
import { Toggle } from "@/components/ui/toggle";

import {
  CaretSection,
  FontSection,
  RaceSection,
  StatsSection,
  ThemeSection,
} from "@/features/typing/components/look-settings";

import { useSettings, useUpdateSettings } from "../api";
import { AutoSavePage } from "./auto-save-page";
import { ResetDefaults } from "./reset-defaults";
import { SettingRow, SettingsSection } from "./settings-ui";
import { MotionSection } from "@/features/typing/components/motion-settings";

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
              label="Focus mode"
              description="The test's options fade out while you type, leaving the text and live stats. Move the mouse to bring them back."
            >
              <Toggle
                label="Focus mode"
                checked={settings.hideUiWhileTyping}
                onChange={(hideUiWhileTyping) => {
                  save({ hideUiWhileTyping });
                }}
              />
            </SettingRow>
          </SettingsSection>
          <SettingsSection title="Theme">
            <div className="px-5 py-4">
              <ThemeSection value={settings} update={save} />
            </div>
          </SettingsSection>
          <SettingsSection title="Font and text">
            <div className="px-5 py-4">
              <FontSection value={settings} update={save} />
            </div>
          </SettingsSection>
          <SettingsSection title="Caret">
            <div className="px-5 py-4">
              <CaretSection value={settings} update={save} />
            </div>
          </SettingsSection>
          <SettingsSection title="Motion">
            <div className="px-5 py-4">
              <MotionSection value={settings} update={save} />
            </div>
          </SettingsSection>
          <SettingsSection title="Race">
            <div className="px-5 py-4">
              <RaceSection value={settings} update={save} />
            </div>
          </SettingsSection>
          <SettingsSection title="Live stats">
            <div className="px-5 py-4">
              <StatsSection value={settings} update={save} />
            </div>
          </SettingsSection>
          <ResetDefaults
            description="A 30-second time test, Roboto Mono at 28 px, a smooth caret and minimal motion: the smoothest, most readable setup. Your language is kept."
            onReset={() => {
              save({
                defaultMode: "TIME",
                defaultDurationSeconds: 30,
                quickRestart: true,
                stopOnError: false,
                hideUiWhileTyping: true,
                caretStyle: "BAR",
                smoothCaret: true,
                display: DEFAULT_TYPING_DISPLAY,
              });
            }}
          />
        </>
      )}
    </AutoSavePage>
  );
}
