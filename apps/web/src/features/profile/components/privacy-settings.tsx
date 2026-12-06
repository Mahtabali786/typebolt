"use client";

import type {
  ProfileVisibility,
  UpdateUserPreferencesRequest,
  UserPreferences,
} from "@typinglab/shared";

import { SegmentedControl } from "@/components/ui/segmented-control";
import { Toggle } from "@/components/ui/toggle";

import { useCurrentUser, usePreferences, useUpdatePreferences, useUpdateProfile } from "../api";
import { AutoSavePage } from "./auto-save-page";
import { SettingRow, SettingsSection } from "./settings-ui";

const VISIBILITY: readonly { value: ProfileVisibility; label: string }[] = [
  { value: "PUBLIC", label: "Everyone" },
  { value: "FRIENDS", label: "Friends" },
  { value: "PRIVATE", label: "Only me" },
];

function ProfileVisibilityRow() {
  const me = useCurrentUser();
  const update = useUpdateProfile();
  return (
    <SettingRow
      label="Who can see your profile"
      description="Your email address is never shown publicly."
    >
      {me.data ? (
        <SegmentedControl
          label="Profile visibility"
          options={VISIBILITY}
          value={me.data.profile.visibility}
          onChange={(visibility) => {
            update.mutate({ visibility });
          }}
        />
      ) : (
        <span className="h-8 w-48 animate-pulse rounded-lg bg-surface-muted" aria-hidden="true" />
      )}
    </SettingRow>
  );
}

export function PrivacySettings() {
  return (
    <AutoSavePage<UserPreferences, UpdateUserPreferencesRequest>
      title="Privacy"
      description="Control what others can see and do."
      query={usePreferences()}
      mutation={useUpdatePreferences()}
    >
      {(preferences, save) => (
        <SettingsSection title="Visibility">
          <ProfileVisibilityRow />
          <SettingRow
            label="Appear on leaderboards"
            description="Hide your rank and rating from public boards."
          >
            <Toggle
              label="Appear on leaderboards"
              checked={preferences.showOnLeaderboards}
              onChange={(showOnLeaderboards) => {
                save({ showOnLeaderboards });
              }}
            />
          </SettingRow>
          <SettingRow label="Allow friend requests">
            <Toggle
              label="Allow friend requests"
              checked={preferences.allowFriendRequests}
              onChange={(allowFriendRequests) => {
                save({ allowFriendRequests });
              }}
            />
          </SettingRow>
        </SettingsSection>
      )}
    </AutoSavePage>
  );
}
