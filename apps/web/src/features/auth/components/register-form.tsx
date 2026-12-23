"use client";

import { registerRequestSchema, usernameSchema } from "@typinglab/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { PasswordField, TextField } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useZodForm } from "@/hooks/use-zod-form";

import { useAuth, useRegister, useUsernameAvailability } from "../api";
import { useNextPath, useRedirectIfAuthenticated } from "../hooks";
import { AuthCard } from "./auth-card";
import { OAuthButtons } from "./oauth-buttons";
import { PasswordStrengthMeter } from "./password-strength-meter";

function UsernameStatus({ username }: { username: string }) {
  const debounced = useDebouncedValue(username.trim().toLowerCase(), 400);
  const locallyValid = usernameSchema.safeParse(debounced).success;
  const availability = useUsernameAvailability(locallyValid ? debounced : "");

  if (!username) return <span>Your public @handle. Letters, digits and underscores.</span>;
  if (!locallyValid) {
    return <span>{usernameSchema.safeParse(username).error?.issues[0]?.message}</span>;
  }
  if (availability.isFetching || debounced !== username.trim().toLowerCase()) {
    return (
      <span className="inline-flex items-center gap-1.5">
        <Spinner className="size-3" /> Checking…
      </span>
    );
  }
  if (availability.data?.available) return <span className="text-success">Available</span>;
  if (availability.data) return <span className="text-error">That username is taken</span>;
  return null;
}

export function RegisterForm() {
  useRedirectIfAuthenticated();
  const router = useRouter();
  const next = useNextPath();
  const register = useRegister();
  const { user } = useAuth();
  const form = useZodForm(registerRequestSchema, { email: "", username: "", password: "" });

  return (
    <AuthCard
      title="Create your account"
      description={
        user?.isGuest
          ? `Your races as ${user.displayName} stay with your new account.`
          : "Keep your history, join ranked races and track your streak."
      }
      footer={
        <>
          <p>
            Already have an account?{" "}
            <Link
              href={`/login?next=${encodeURIComponent(next)}`}
              className="font-medium text-accent hover:underline"
            >
              Sign in
            </Link>
          </p>
          <p className="mt-3 text-xs">
            By continuing you agree to the{" "}
            <Link href="/terms" className="underline underline-offset-2 hover:text-fg">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="underline underline-offset-2 hover:text-fg">
              Privacy Policy
            </Link>
            .
          </p>
        </>
      }
    >
      <div className="mb-5">
        <OAuthButtons next={next} verb="Sign up" />
      </div>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          const input = form.validate();
          if (!input) return;
          register.mutate(input, {
            onSuccess: () => {
              router.replace(next);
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
          value={form.values.email}
          error={form.errors.email}
          onChange={(event) => {
            form.setField("email", event.target.value);
          }}
        />
        <TextField
          label="Username"
          name="username"
          autoComplete="username"
          spellCheck={false}
          value={form.values.username}
          error={form.errors.username}
          hint={<UsernameStatus username={form.values.username} />}
          onChange={(event) => {
            form.setField("username", event.target.value);
          }}
        />
        <PasswordField
          label="Password"
          name="password"
          autoComplete="new-password"
          value={form.values.password}
          error={form.errors.password}
          hint={<PasswordStrengthMeter password={form.values.password} />}
          onChange={(event) => {
            form.setField("password", event.target.value);
          }}
        />
        <Button type="submit" pending={register.isPending} className="mt-2 w-full">
          Create account
        </Button>
      </form>
    </AuthCard>
  );
}
