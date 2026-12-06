import type { Metadata } from "next";
import { Suspense } from "react";

import { LoginForm } from "@/features/auth/components/login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function Page() {
  // Suspense: the form reads search params, which are only known at request time.
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
