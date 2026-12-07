"use client";

import { type REPORT_REASONS } from "@typinglab/shared";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { TextAreaField } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { errorMessage } from "@/lib/api-client";

import { useReport } from "../api";

type Reason = (typeof REPORT_REASONS)[number];

const REASON_OPTIONS = [
  { value: "CHEATING", label: "Cheating" },
  { value: "OFFENSIVE_CONTENT", label: "Offensive name or picture" },
  { value: "HARASSMENT", label: "Harassment" },
  { value: "SPAM", label: "Spam" },
  { value: "OTHER", label: "Something else" },
] as const satisfies readonly { value: Reason; label: string }[];

/** Reports a user to the moderators. Collapsed behind a link until needed. */
export function ReportForm({ username }: { username: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<Reason>("CHEATING");
  const [details, setDetails] = useState("");
  const report = useReport();

  if (report.isSuccess) {
    return <p className="text-xs text-fg-muted">Thanks — the moderators will take a look.</p>;
  }
  if (!open) {
    return (
      <button
        type="button"
        className="text-xs text-fg-subtle hover:text-fg hover:underline"
        onClick={() => {
          setOpen(true);
        }}
      >
        Report this user
      </button>
    );
  }
  return (
    <form
      className="flex w-full max-w-md flex-col gap-3 rounded-xl border border-border p-4"
      onSubmit={(event) => {
        event.preventDefault();
        report.mutate({ username, reason, details: details.trim() || undefined });
      }}
    >
      <h2 className="text-sm font-semibold">Report @{username}</h2>
      <Select aria-label="Reason" value={reason} options={REASON_OPTIONS} onChange={setReason} />
      <TextAreaField
        label="Details (optional)"
        maxLength={1000}
        rows={3}
        value={details}
        onChange={(event) => {
          setDetails(event.target.value);
        }}
      />
      {report.error && (
        <p role="alert" className="text-xs text-error">
          {errorMessage(report.error)}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" variant="danger" className="h-8 text-xs" pending={report.isPending}>
          Send report
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="h-8 text-xs"
          onClick={() => {
            setOpen(false);
          }}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
