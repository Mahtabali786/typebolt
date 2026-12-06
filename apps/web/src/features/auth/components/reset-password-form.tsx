"use client";

import { emailTokenSchema, passwordSchema } from "@typinglab/shared";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { z } from "zod";

import { Alert } from "@/components/ui/alert";
import { Button, ButtonLink } from "@/components/ui/button";
import { PasswordField } from "@/components/ui/field";
import { useZodForm } from "@/hooks/use-zod-form";

import { useResetPassword } from "../api";
import { AuthCard } from "./auth-card";
import { PasswordStrengthMeter } from "./password-strength-meter";

const resetFormSchema = z
  .object({ password: passwordSchema, confirm: z.string() })
  .refine((value) => value.password === value.confirm, {
    path: ["confirm"],
    error: "Passwords don't match",
  });

export function ResetPasswordForm() {
  const token = useSearchParams().get("token") ?? "";
  const tokenValid = emailTokenSchema.safeParse(token).success;
  const reset = useResetPassword();
  const form = useZodForm(resetFormSchema, { password: "", confirm: "" });

  if (!tokenValid) {
    return (
      <AuthCard title="This link doesn't work">
        <Alert tone="error">The reset link is incomplete or malformed.</Alert>
        <ButtonLink href="/forgot-password" className="mt-6 w-full">
          Request a new link
        </ButtonLink>
      </AuthCard>
    );
  }

  if (reset.isSuccess) {
    return (
      <AuthCard title="Password updated">
        <Alert tone="success">
          Your password has been changed and you&apos;ve been signed out of every device.
        </Alert>
        <ButtonLink href="/login" className="mt-6 w-full">
          Sign in
        </ButtonLink>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Choose a new password"
      description="You'll be signed out everywhere and can sign in with the new password."
      footer={
        <Link href="/forgot-password" className="font-medium text-accent hover:underline">
          Need a new link?
        </Link>
      }
    >
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          const input = form.validate();
          if (!input) return;
          reset.mutate({ token, password: input.password }, { onError: form.applyServerError });
        }}
      >
        {form.formError && <Alert tone="error">{form.formError}</Alert>}
        <PasswordField
          label="New password"
          name="password"
          autoComplete="new-password"
          autoFocus
          value={form.values.password}
          error={form.errors.password}
          hint={<PasswordStrengthMeter password={form.values.password} />}
          onChange={(event) => {
            form.setField("password", event.target.value);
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
        <Button type="submit" pending={reset.isPending} className="mt-2 w-full">
          Update password
        </Button>
      </form>
    </AuthCard>
  );
}
