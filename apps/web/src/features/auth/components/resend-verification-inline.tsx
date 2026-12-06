"use client";

import { errorMessage } from "@/lib/api-client";

import { useResendVerification } from "../api";

export function ResendVerificationButtonInline() {
  const resend = useResendVerification();
  if (resend.isSuccess) return <span className="text-success">Link sent — check your inbox.</span>;
  return (
    <>
      <button
        type="button"
        disabled={resend.isPending}
        onClick={() => {
          resend.mutate();
        }}
        className="font-medium text-accent hover:underline disabled:opacity-60"
      >
        {resend.isPending ? "Sending…" : "Resend link"}
      </button>
      {resend.isError && <span className="text-error">{errorMessage(resend.error)}</span>}
    </>
  );
}
