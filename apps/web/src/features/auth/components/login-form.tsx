"use client";

import { loginRequestSchema } from "@typinglab/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { PasswordField, TextField } from "@/components/ui/field";
import { useZodForm } from "@/hooks/use-zod-form";

import { useLogin } from "../api";
import { useNextPath, useRedirectIfAuthenticated } from "../hooks";
import { AuthCard } from "./auth-card";
import { OAuthButtons, OAuthErrorNotice } from "./oauth-buttons";

export function LoginForm() {
  useRedirectIfAuthenticated();
  const router = useRouter();
  const next = useNextPath();
  const login = useLogin();
  const form = useZodForm(loginRequestSchema, { identifier: "", password: "" });

  return (
    <AuthCard
      title="Welcome back"
      description="Sign in to keep your history, streak and rating."
      footer={
        <>
          New to TypeBolt?{" "}
          <Link
            href={`/signup?next=${encodeURIComponent(next)}`}
            className="font-medium text-accent hover:underline"
          >
            Create an account
          </Link>
        </>
      }
    >
      <div className="mb-5 flex flex-col gap-4">
        <OAuthErrorNotice />
        <OAuthButtons next={next} />
      </div>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          const input = form.validate();
          if (!input) return;
          login.mutate(input, {
            onSuccess: () => {
              router.replace(next);
            },
            onError: form.applyServerError,
          });
        }}
      >
        {form.formError && <Alert tone="error">{form.formError}</Alert>}
        <TextField
          label="Email or username"
          name="identifier"
          autoComplete="username"
          value={form.values.identifier}
          error={form.errors.identifier}
          onChange={(event) => {
            form.setField("identifier", event.target.value);
          }}
        />
        <PasswordField
          label="Password"
          name="password"
          autoComplete="current-password"
          value={form.values.password}
          error={form.errors.password}
          aside={
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-accent hover:underline"
            >
              Forgot password?
            </Link>
          }
          onChange={(event) => {
            form.setField("password", event.target.value);
          }}
        />
        <Button type="submit" pending={login.isPending} className="mt-2 w-full">
          Sign in
        </Button>
      </form>
    </AuthCard>
  );
}
