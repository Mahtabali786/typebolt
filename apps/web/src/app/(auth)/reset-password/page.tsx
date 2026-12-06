import type { Metadata } from "next";
import { Suspense } from "react";

import { ResetPasswordForm } from "@/features/auth/components/reset-password-form";

export const metadata: Metadata = { title: "Choose a new password" };

export default function Page() {
  // Suspense: the form reads search params, which are only known at request time.
  return (
    <Suspense>
      <ResetPasswordForm />
    </Suspense>
  );
}
