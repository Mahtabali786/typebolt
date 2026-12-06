"use client";

import { BIO_MAX, updateProfileRequestSchema, type CurrentUser } from "@typinglab/shared";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { TextAreaField, TextField } from "@/components/ui/field";
import { useZodForm } from "@/hooks/use-zod-form";

import { useCurrentUser, useUpdateProfile } from "../api";
import { AvatarUploader } from "./avatar-uploader";
import { LoadError, SettingsPage, SettingsSection, SettingsSkeleton } from "./settings-ui";

function countryName(code: string): string | null {
  if (!/^[A-Za-z]{2}$/.test(code)) return null;
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code.toUpperCase()) ?? null;
  } catch {
    return null;
  }
}

function ProfileForm({ user }: { user: CurrentUser }) {
  const update = useUpdateProfile();
  const form = useZodForm(updateProfileRequestSchema, {
    displayName: user.profile.displayName,
    bio: user.profile.bio ?? "",
    location: user.profile.location ?? "",
    countryCode: user.profile.countryCode ?? "",
    visibility: user.profile.visibility,
  });
  const country = countryName(form.values.countryCode);

  return (
    <form
      noValidate
      className="flex flex-col gap-4 px-5 py-5"
      onSubmit={(event) => {
        event.preventDefault();
        const input = form.validate();
        if (!input) return;
        update.mutate(input, { onError: form.applyServerError });
      }}
    >
      {form.formError && <Alert tone="error">{form.formError}</Alert>}
      <TextField
        label="Display name"
        name="displayName"
        autoComplete="nickname"
        maxLength={40}
        value={form.values.displayName}
        error={form.errors.displayName}
        hint={`Shown on your profile, races and leaderboards. Your handle stays @${user.username}.`}
        onChange={(event) => {
          form.setField("displayName", event.target.value);
        }}
      />
      <TextAreaField
        label="Bio"
        name="bio"
        rows={3}
        maxLength={BIO_MAX}
        value={form.values.bio}
        error={form.errors.bio}
        hint={`${form.values.bio.length} / ${BIO_MAX}`}
        onChange={(event) => {
          form.setField("bio", event.target.value);
        }}
      />
      <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
        <TextField
          label="Location"
          name="location"
          autoComplete="address-level2"
          placeholder="e.g. Lahore"
          value={form.values.location}
          error={form.errors.location}
          onChange={(event) => {
            form.setField("location", event.target.value);
          }}
        />
        <TextField
          label="Country code"
          name="countryCode"
          placeholder="PK"
          maxLength={2}
          spellCheck={false}
          className="uppercase"
          value={form.values.countryCode}
          error={form.errors.countryCode}
          hint={country ?? "For country leaderboards"}
          onChange={(event) => {
            form.setField("countryCode", event.target.value);
          }}
        />
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" pending={update.isPending}>
          Save profile
        </Button>
        {update.isSuccess && (
          <span className="text-sm text-success" role="status">
            Saved
          </span>
        )}
      </div>
    </form>
  );
}

export function ProfileSettings() {
  const me = useCurrentUser();
  return (
    <SettingsPage title="Profile" description="How other typists see you.">
      {me.isPending ? (
        <SettingsSkeleton />
      ) : me.isError ? (
        <LoadError error={me.error} onRetry={() => void me.refetch()} />
      ) : (
        <>
          <SettingsSection title="Photo">
            <AvatarUploader user={me.data} />
          </SettingsSection>
          <SettingsSection title="Public details">
            <ProfileForm key={me.data.id} user={me.data} />
          </SettingsSection>
        </>
      )}
    </SettingsPage>
  );
}
