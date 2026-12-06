import type { Metadata } from "next";
import { Suspense } from "react";

import { RegisterForm } from "@/features/auth/components/register-form";

export const metadata: Metadata = { title: "Create account" };

export default function Page() {
  // Suspense: the form reads search params, which are only known at request time.
  return (
    <Suspense>
      <RegisterForm />
    </Suspense>
  );
}
