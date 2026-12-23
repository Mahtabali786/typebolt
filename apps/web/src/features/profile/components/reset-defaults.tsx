"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";

import { SettingRow, SettingsSection } from "./settings-ui";

/**
 * Puts a settings page back to the recommended defaults, after a second click to confirm.
 * The defaults are the smoothest, most readable setup (see docs/TYPING_PERFORMANCE.md).
 */
export function ResetDefaults({
  description,
  onReset,
}: {
  description: string;
  onReset: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  return (
    <SettingsSection title="Defaults">
      <SettingRow label="Restore recommended settings" description={description}>
        {confirming ? (
          <div className="flex gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setConfirming(false);
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                onReset();
                setConfirming(false);
              }}
            >
              Restore
            </Button>
          </div>
        ) : (
          <Button
            variant="secondary"
            onClick={() => {
              setConfirming(true);
            }}
          >
            Restore defaults
          </Button>
        )}
      </SettingRow>
    </SettingsSection>
  );
}
