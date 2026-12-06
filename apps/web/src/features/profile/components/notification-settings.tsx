"use client";

import type { UpdateUserPreferencesRequest, UserPreferences } from "@typinglab/shared";

import { Toggle } from "@/components/ui/toggle";

import { usePreferences, useUpdatePreferences } from "../api";
import { AutoSavePage } from "./auto-save-page";
import { SettingRow, SettingsSection } from "./settings-ui";

type NotificationKey =
  "emailWeeklySummary" | "emailProductUpdates" | "notifyFriendRequests" | "notifyRaceInvites";

const ROWS: readonly { key: NotificationKey; label: string; description: string }[] = [
  {
    key: "emailWeeklySummary",
    label: "Weekly summary",
    description: "Your progress, by email, every Monday.",
  },
  {
    key: "emailProductUpdates",
    label: "Product updates",
    description: "Occasional news about new features.",
  },
  {
    key: "notifyFriendRequests",
    label: "Friend requests",
    description: "When someone wants to add you.",
  },
  {
    key: "notifyRaceInvites",
    label: "Race invitations",
    description: "When a friend invites you to a room.",
  },
];

export function NotificationSettings() {
  return (
    <AutoSavePage<UserPreferences, UpdateUserPreferencesRequest>
      title="Notifications"
      description="Choose what we tell you about."
      query={usePreferences()}
      mutation={useUpdatePreferences()}
    >
      {(preferences, save) => (
        <SettingsSection title="Notifications">
          {ROWS.map((row) => (
            <SettingRow key={row.key} label={row.label} description={row.description}>
              <Toggle
                label={row.label}
                checked={preferences[row.key]}
                onChange={(checked) => {
                  save({ [row.key]: checked });
                }}
              />
            </SettingRow>
          ))}
        </SettingsSection>
      )}
    </AutoSavePage>
  );
}
