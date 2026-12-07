"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { errorMessage } from "@/lib/api-client";

/**
 * A destructive or sensitive action: it needs a reason (kept in the audit log) and, when
 * `confirmText` is set, that text typed again before the button enables.
 */
export function ConfirmForm({
  title,
  description,
  confirmText,
  actionLabel,
  danger = false,
  pending,
  error,
  onSubmit,
  onCancel,
}: {
  title: string;
  description: string;
  confirmText?: string;
  actionLabel: string;
  danger?: boolean;
  pending: boolean;
  error: unknown;
  onSubmit: (input: { reason: string; confirm: string }) => void;
  onCancel: () => void;
}) {
  const [reason, setReason] = useState("");
  const [confirm, setConfirm] = useState("");
  const ready =
    reason.trim().length >= 3 && (confirmText === undefined || confirm.trim() === confirmText);
  return (
    <form
      className="flex flex-col gap-3 rounded-xl border border-border p-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (ready) onSubmit({ reason: reason.trim(), confirm: confirm.trim() });
      }}
    >
      <h3 className="text-sm font-semibold">{title}</h3>
      <p className="text-xs text-fg-muted">{description}</p>
      <TextField
        label="Reason (recorded in the audit log)"
        value={reason}
        maxLength={500}
        onChange={(event) => {
          setReason(event.target.value);
        }}
      />
      {confirmText !== undefined && (
        <TextField
          label={`Type ${confirmText} to confirm`}
          value={confirm}
          autoComplete="off"
          onChange={(event) => {
            setConfirm(event.target.value);
          }}
        />
      )}
      {error !== null && error !== undefined && (
        <p role="alert" className="text-xs text-error">
          {errorMessage(error)}
        </p>
      )}
      <div className="flex gap-2">
        <Button
          type="submit"
          variant={danger ? "danger" : "primary"}
          className="h-8 text-xs"
          disabled={!ready}
          pending={pending}
        >
          {actionLabel}
        </Button>
        <Button type="button" variant="ghost" className="h-8 text-xs" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
