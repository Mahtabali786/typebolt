"use client";

import { PASSWORD_RULES, passwordSchema } from "@typinglab/shared";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { z } from "zod";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { PasswordField } from "@/components/ui/field";
import { useChangePassword, useLogoutEverywhere } from "@/features/auth/api";
import { PasswordStrengthMeter } from "@/features/auth/components/password-strength-meter";
import { ResendVerificationButton } from "@/features/auth/components/resend-verification-button";
import { useZodForm } from "@/hooks/use-zod-form";
import { errorMessage } from "@/lib/api-client";

import { useCurrentUser } from "../api";
import {
  LoadError,
  SettingRow,
  SettingsPage,
  SettingsSection,
  SettingsSkeleton,
} from "./settings-ui";

const changePasswordFormSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password").max(PASSWORD_RULES.max),
    newPassword: passwordSchema,
    confirm: z.string(),
  })
  .refine((value) => value.newPassword === value.confirm, {
    path: ["confirm"],
    error: "Passwords don't match",
  });

function ChangePasswordForm() {
  const change = useChangePassword();
  const form = useZodForm(changePasswordFormSchema, {
    currentPassword: "",
    newPassword: "",
    confirm: "",
  });

  return (
    <form
      noValidate
      className="flex max-w-md flex-col gap-4 px-5 py-5"
      onSubmit={(event) => {
        event.preventDefault();
        const input = form.validate();
        if (!input) return;
        change.mutate(
          { currentPassword: input.currentPassword, newPassword: input.newPassword },
          {
            onSuccess: () => {
              form.setValues({ currentPassword: "", newPassword: "", confirm: "" });
            },
            onError: form.applyServerError,
          },
        );
      }}
    >
      {form.formError && <Alert tone="error">{form.formError}</Alert>}
      {change.isSuccess && (
        <Alert tone="success">Password changed. Your other devices have been signed out.</Alert>
      )}
      <PasswordField
        label="Current password"
        name="currentPassword"
        autoComplete="current-password"
        value={form.values.currentPassword}
        error={form.errors.currentPassword}
        onChange={(event) => {
          form.setField("currentPassword", event.target.value);
        }}
      />
      <PasswordField
        label="New password"
        name="newPassword"
        autoComplete="new-password"
        value={form.values.newPassword}
        error={form.errors.newPassword}
        hint={<PasswordStrengthMeter password={form.values.newPassword} />}
        onChange={(event) => {
          form.setField("newPassword", event.target.value);
        }}
      />
      <PasswordField
        label="Confirm new password"
        name="confirm"
        autoComplete="new-password"
        value={form.values.confirm}
        error={form.errors.confirm}
        onChange={(event) => {
          form.setField("confirm", event.target.value);
        }}
      />
      <div>
        <Button type="submit" pending={change.isPending}>
          Change password
        </Button>
      </div>
    </form>
  );
}

function SignOutEverywhere() {
  const router = useRouter();
  const logoutAll = useLogoutEverywhere();
  const [confirming, setConfirming] = useState(false);

  return (
    <SettingRow
      label="Sign out everywhere"
      description="Ends every session on every device, including this one."
    >
      {confirming ? (
        <div className="flex items-center gap-2">
          <Button
            variant="danger"
            pending={logoutAll.isPending}
            onClick={() => {
              logoutAll.mutate(undefined, {
                onSuccess: () => {
                  router.replace("/login");
                },
              });
            }}
          >
            Yes, sign out all devices
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setConfirming(false);
            }}
          >
            Cancel
          </Button>
        </div>
      ) : (
        <Button
          variant="danger"
          onClick={() => {
            setConfirming(true);
          }}
        >
          Sign out everywhere
        </Button>
      )}
      {logoutAll.isError && (
        <p className="w-full text-xs text-error">{errorMessage(logoutAll.error)}</p>
      )}
    </SettingRow>
  );
}

export function AccountSettings() {
  const me = useCurrentUser();
  return (
    <SettingsPage title="Account & security" description="Sign-in details and active sessions.">
      {me.isPending ? (
        <SettingsSkeleton />
      ) : me.isError ? (
        <LoadError error={me.error} onRetry={() => void me.refetch()} />
      ) : (
        <>
          <SettingsSection title="Sign-in">
            <SettingRow label="Email" description="Private — never shown on your profile.">
              <span className="flex items-center gap-2 text-sm">
                {me.data.email}
                <span
                  className={
                    me.data.emailVerified
                      ? "rounded-full bg-success/10 px-2 py-0.5 text-xs text-success"
                      : "rounded-full bg-warning/10 px-2 py-0.5 text-xs text-warning"
                  }
                >
                  {me.data.emailVerified ? "Verified" : "Not verified"}
                </span>
              </span>
            </SettingRow>
            {!me.data.emailVerified && (
              <SettingRow label="Confirm your email" description="Required for password resets.">
                <ResendVerificationButton variant="secondary" />
              </SettingRow>
            )}
            <SettingRow label="Username" description="Your public handle.">
              <span className="font-mono text-sm">@{me.data.username}</span>
            </SettingRow>
          </SettingsSection>
          {me.data.hasPassword && (
            <SettingsSection title="Password">
              <ChangePasswordForm />
            </SettingsSection>
          )}
          <SettingsSection title="Sessions">
            <SignOutEverywhere />
          </SettingsSection>
        </>
      )}
    </SettingsPage>
  );
}
