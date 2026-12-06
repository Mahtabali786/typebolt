import type { Metadata } from "next";
import { Suspense } from "react";

import { ForgotPasswordForm } from "@/features/auth/components/forgot-password-form";

export const metadata: Metadata = { title: "Reset password" };

export default function Page() {
  // Suspense: the form reads search params, which are only known at request time.
  return (
    <Suspense>
      <ForgotPasswordForm />
    </Suspense>
  );
}
