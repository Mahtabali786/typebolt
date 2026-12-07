"use client";

import type { PlatformSettings } from "@typinglab/shared";
import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { TextAreaField, TextField } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { errorMessage } from "@/lib/api-client";

import { usePlatformSettings, useUpdateSettings } from "../api";
import { PageTitle, Panel, Switch } from "./ui";

function SettingsForm({ current }: { current: PlatformSettings }) {
  const update = useUpdateSettings();
  const [registrationOpen, setRegistrationOpen] = useState(current.registrationOpen);
  const [matchmakingEnabled, setMatchmakingEnabled] = useState(current.matchmakingEnabled);
  const [announcement, setAnnouncement] = useState(current.announcement ?? "");
  const [reason, setReason] = useState("");
  const next: PlatformSettings = {
    registrationOpen,
    matchmakingEnabled,
    announcement: announcement.trim() || null,
  };
  const changed = (Object.keys(next) as (keyof PlatformSettings)[]).filter(
    (key) => next[key] !== current[key],
  );

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        const patch = Object.fromEntries(changed.map((key) => [key, next[key]]));
        update.mutate(
          { ...patch, reason: reason.trim() },
          {
            onSuccess: () => {
              setReason("");
            },
          },
        );
      }}
    >
      <Panel title="Access">
        <div className="flex flex-col gap-3">
          <Switch
            label="New accounts can sign up"
            checked={registrationOpen}
            onChange={setRegistrationOpen}
          />
          <Switch
            label="Quick match (ranked races) is available"
            checked={matchmakingEnabled}
            onChange={setMatchmakingEnabled}
          />
        </div>
      </Panel>
      <Panel title="Announcement">
        <TextAreaField
          label="Shown at the top of every page (leave empty for none)"
          rows={2}
          maxLength={280}
          value={announcement}
          onChange={(event) => {
            setAnnouncement(event.target.value);
          }}
        />
      </Panel>
      <div className="flex max-w-md flex-col gap-3">
        <TextField
          label="Reason for the change (recorded in the audit log)"
          value={reason}
          maxLength={500}
          onChange={(event) => {
            setReason(event.target.value);
          }}
        />
        {update.error && (
          <p role="alert" className="text-xs text-error">
            {errorMessage(update.error)}
          </p>
        )}
        {update.isSuccess && changed.length === 0 && <p className="text-xs text-success">Saved.</p>}
        <Button
          type="submit"
          disabled={changed.length === 0 || reason.trim().length < 3}
          pending={update.isPending}
        >
          Save{" "}
          {changed.length > 0
            ? `${String(changed.length)} change${changed.length === 1 ? "" : "s"}`
            : "changes"}
        </Button>
      </div>
    </form>
  );
}

/** Platform-wide switches and the site announcement. */
export function SettingsView() {
  const settings = usePlatformSettings();
  return (
    <div className="flex flex-col gap-4">
      <PageTitle
        title="Platform settings"
        description="Changes apply within a few seconds and are audited."
      />
      {settings.isPending ? (
        <Spinner />
      ) : settings.error ? (
        <Alert tone="error">{errorMessage(settings.error)}</Alert>
      ) : (
        <SettingsForm key={JSON.stringify(settings.data)} current={settings.data} />
      )}
    </div>
  );
}
