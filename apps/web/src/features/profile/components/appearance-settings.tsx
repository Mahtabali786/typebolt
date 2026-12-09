"use client";

import type {
  ThemePreference,
  UpdateUserPreferencesRequest,
  UserPreferences,
} from "@typinglab/shared";
import { useMemo } from "react";

import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select";
import { usePreferencesStore, type Theme } from "@/stores/preferences-store";

import { ExperienceSettings } from "@/features/appearance/components/experience-settings";

import { usePreferences, useUpdatePreferences } from "../api";
import { AutoSavePage } from "./auto-save-page";
import { SettingRow, SettingsSection } from "./settings-ui";

const THEMES: readonly { value: ThemePreference; label: string }[] = [
  { value: "LIGHT", label: "Light" },
  { value: "DARK", label: "Dark" },
  { value: "SYSTEM", label: "System" },
];
const LOCALES = [
  { value: "en", label: "English" },
  { value: "ur", label: "اردو (Urdu)" },
] as const;

const toLocalTheme = (theme: ThemePreference): Theme => theme.toLowerCase() as Theme;

export function AppearanceSettings() {
  const setLocalTheme = usePreferencesStore((state) => state.setTheme);
  const timeZones = useMemo(
    () =>
      Intl.supportedValuesOf("timeZone").map((zone) => ({
        value: zone,
        label: zone.replaceAll("_", " "),
      })),
    [],
  );
  const deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  return (
    <AutoSavePage<UserPreferences, UpdateUserPreferencesRequest>
      title="Appearance & experience"
      description="Theme, background, effects and motion across the whole site, plus language and time zone."
      query={usePreferences()}
      mutation={useUpdatePreferences()}
    >
      {(preferences, save) => (
        <>
          <ExperienceSettings />
          <SettingsSection title="Display">
            <SettingRow
              label="Light or dark"
              description="For the TypingLab theme; the others choose for themselves. Applies on this device immediately."
            >
              <SegmentedControl
                label="Theme"
                options={THEMES}
                value={preferences.theme}
                onChange={(theme) => {
                  setLocalTheme(toLocalTheme(theme));
                  save({ theme });
                }}
              />
            </SettingRow>
            <SettingRow
              label="Interface language"
              description="Translations are on the way; your choice is saved."
            >
              <Select
                aria-label="Interface language"
                value={preferences.locale}
                options={LOCALES}
                onChange={(locale) => {
                  save({ locale });
                }}
              />
            </SettingRow>
            <SettingRow
              label="Time zone"
              description="Decides when your day — and your streak — rolls over."
            >
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  aria-label="Time zone"
                  className="max-w-64"
                  value={preferences.timeZone}
                  options={
                    timeZones.some((zone) => zone.value === preferences.timeZone)
                      ? timeZones
                      : [{ value: preferences.timeZone, label: preferences.timeZone }, ...timeZones]
                  }
                  onChange={(timeZone) => {
                    save({ timeZone });
                  }}
                />
                {deviceZone !== preferences.timeZone && (
                  <Button
                    variant="ghost"
                    className="h-9"
                    onClick={() => {
                      save({ timeZone: deviceZone });
                    }}
                  >
                    Use {deviceZone}
                  </Button>
                )}
              </div>
            </SettingRow>
          </SettingsSection>
        </>
      )}
    </AutoSavePage>
  );
}
