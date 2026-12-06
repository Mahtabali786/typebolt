import type { Metadata } from "next";
import { Suspense } from "react";

import { VerifyEmailStatus } from "@/features/auth/components/verify-email-status";

export const metadata: Metadata = { title: "Confirm email" };

export default function Page() {
  // Suspense: the form reads search params, which are only known at request time.
  return (
    <Suspense>
      <VerifyEmailStatus />
    </Suspense>
  );
}
