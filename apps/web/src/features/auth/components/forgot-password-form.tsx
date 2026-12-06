"use client";

import { forgotPasswordRequestSchema } from "@typinglab/shared";
import Link from "next/link";
import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { useZodForm } from "@/hooks/use-zod-form";

import { useForgotPassword } from "../api";
import { AuthCard } from "./auth-card";

export function ForgotPasswordForm() {
  const forgot = useForgotPassword();
  const form = useZodForm(forgotPasswordRequestSchema, { email: "" });
  const [sentTo, setSentTo] = useState<string | null>(null);

  const backToSignIn = (
    <Link href="/login" className="font-medium text-accent hover:underline">
      Back to sign in
    </Link>
  );

  if (sentTo) {
    return (
      <AuthCard title="Check your email" footer={backToSignIn}>
        <Alert tone="success">
          If an account exists for <strong>{sentTo}</strong>, we&apos;ve sent a link to reset its
          password. It expires in 30 minutes.
        </Alert>
        <p className="mt-4 text-sm text-fg-muted">
          Nothing arrived? Check your spam folder, or{" "}
          <button
            type="button"
            className="font-medium text-accent hover:underline"
            onClick={() => {
              setSentTo(null);
            }}
          >
            try again
          </button>
          .
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Reset your password"
      description="Enter the email you signed up with and we'll send you a reset link."
      footer={backToSignIn}
    >
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          const input = form.validate();
          if (!input) return;
          forgot.mutate(input, {
            onSuccess: () => {
              setSentTo(input.email);
            },
            onError: form.applyServerError,
          });
        }}
      >
        {form.formError && <Alert tone="error">{form.formError}</Alert>}
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          autoFocus
          value={form.values.email}
          error={form.errors.email}
          onChange={(event) => {
            form.setField("email", event.target.value);
          }}
        />
        <Button type="submit" pending={forgot.isPending} className="mt-2 w-full">
          Send reset link
        </Button>
      </form>
    </AuthCard>
  );
}
