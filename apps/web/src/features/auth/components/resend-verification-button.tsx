"use client";

import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/api-client";

import { useResendVerification } from "../api";

export function ResendVerificationButton({
  variant = "primary",
}: {
  variant?: "primary" | "secondary";
}) {
  const resend = useResendVerification();
  if (resend.isSuccess) {
    return <p className="text-sm text-success">A new confirmation link is on its way.</p>;
  }
  return (
    <div className="flex flex-col gap-2">
      <Button
        variant={variant}
        pending={resend.isPending}
        onClick={() => {
          resend.mutate();
        }}
      >
        Send a new confirmation link
      </Button>
      {resend.isError && <p className="text-xs text-error">{errorMessage(resend.error)}</p>}
    </div>
  );
}
