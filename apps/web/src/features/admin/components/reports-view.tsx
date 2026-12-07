"use client";

import {
  ALL_REPORT_REASONS,
  hasPermission,
  REPORT_TARGET_TYPES,
  type AdminReport,
} from "@typinglab/shared";
import Link from "next/link";
import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/features/auth/api";
import { errorMessage } from "@/lib/api-client";

import { useReports, useResolveReport } from "../api";
import { formatDateTime, PageTitle, Pager, StatusBadge } from "./ui";

const STATUS_OPTIONS = [
  { value: "active", label: "Open queue" },
  { value: "OPEN", label: "Open" },
  { value: "REVIEWING", label: "In review" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "DISMISSED", label: "Dismissed" },
  { value: "all", label: "All" },
];
const TONE = { OPEN: "warn", REVIEWING: "warn", RESOLVED: "ok", DISMISSED: "muted" } as const;
const label = (value: string) => value.toLowerCase().replaceAll("_", " ");

function Resolve({ report }: { report: AdminReport }) {
  const resolve = useResolveReport();
  const [note, setNote] = useState("");
  const closed = report.status === "RESOLVED" || report.status === "DISMISSED";
  const run = (status: "REVIEWING" | "RESOLVED" | "DISMISSED", invalidateResult = false) => {
    resolve.mutate({
      id: report.id,
      body: { status, invalidateResult, ...(note.trim() && { note: note.trim() }) },
    });
  };
  if (closed) return null;
  const invalidatable =
    report.target.type === "ATTEMPT" &&
    report.target.attempt !== null &&
    report.target.attempt.status !== "INVALIDATED";
  return (
    <div className="mt-2 flex flex-col gap-2">
      <input
        aria-label="Note"
        placeholder="Note for the record (optional)"
        maxLength={1000}
        className="h-8 rounded-lg border border-border bg-surface px-2.5 text-xs"
        value={note}
        onChange={(event) => {
          setNote(event.target.value);
        }}
      />
      <div className="flex flex-wrap gap-2">
        {report.status === "OPEN" && (
          <Button
            variant="secondary"
            className="h-7 text-xs"
            disabled={resolve.isPending}
            onClick={() => {
              run("REVIEWING");
            }}
          >
            Start review
          </Button>
        )}
        <Button
          className="h-7 text-xs"
          disabled={resolve.isPending}
          onClick={() => {
            run("RESOLVED");
          }}
        >
          Resolve
        </Button>
        {invalidatable && (
          <Button
            variant="danger"
            className="h-7 text-xs"
            disabled={resolve.isPending}
            onClick={() => {
              if (
                window.confirm(
                  "Invalidate this result? It stops counting for records, leaderboards and achievements.",
                )
              ) {
                run("RESOLVED", true);
              }
            }}
          >
            Invalidate result & resolve
          </Button>
        )}
        <Button
          variant="ghost"
          className="h-7 text-xs"
          disabled={resolve.isPending}
          onClick={() => {
            run("DISMISSED");
          }}
        >
          Dismiss
        </Button>
      </div>
      {resolve.error && (
        <p role="alert" className="text-xs text-error">
          {errorMessage(resolve.error)}
        </p>
      )}
    </div>
  );
}

/** The moderation queue: user, result and race reports, oldest first. */
export function ReportsView() {
  const { user } = useAuth();
  const canResolve = user ? hasPermission(user.role, "reports.resolve") : false;
  const [status, setStatus] = useState("active");
  const [reason, setReason] = useState("");
  const [targetType, setTargetType] = useState("");
  const [page, setPage] = useState(1);
  const reports = useReports({ status, reason, targetType, page, pageSize: 20 });

  return (
    <div className="flex flex-col gap-4">
      <PageTitle title="Reports" description="Reports from players, oldest first." />
      <div className="flex flex-wrap gap-2">
        <Select
          aria-label="Status"
          value={status}
          options={STATUS_OPTIONS}
          onChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
        />
        <Select
          aria-label="Reason"
          value={reason}
          options={[
            { value: "", label: "Any reason" },
            ...ALL_REPORT_REASONS.map((value) => ({ value, label: label(value) })),
          ]}
          onChange={(value) => {
            setReason(value);
            setPage(1);
          }}
        />
        <Select
          aria-label="Reported"
          value={targetType}
          options={[
            { value: "", label: "Anything" },
            ...REPORT_TARGET_TYPES.map((value) => ({ value, label: label(value) })),
          ]}
          onChange={(value) => {
            setTargetType(value);
            setPage(1);
          }}
        />
      </div>
      {reports.isPending ? (
        <Spinner />
      ) : reports.error ? (
        <Alert tone="error">{errorMessage(reports.error)}</Alert>
      ) : reports.data.items.length === 0 ? (
        <p className="text-sm text-fg-muted">Nothing here. The queue is clear.</p>
      ) : (
        <>
          <ul className="flex flex-col gap-3">
            {reports.data.items.map((report) => (
              <li key={report.id} className="rounded-xl border border-border p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="text-sm">
                    <span className="font-medium">{label(report.reason)}</span>{" "}
                    <span className="text-fg-muted">· {label(report.target.type)}:</span>{" "}
                    {report.target.user ? (
                      <Link
                        href={`/admin/users/${report.target.user.id}`}
                        className="font-medium text-accent hover:underline"
                      >
                        @{report.target.user.username}
                      </Link>
                    ) : null}{" "}
                    <span className="text-fg-muted">
                      {report.target.type === "USER" ? "" : report.target.label}
                    </span>
                    {report.target.attempt && (
                      <span className="ms-1 text-xs text-fg-muted">
                        ({label(report.target.attempt.integrityStatus)},{" "}
                        {label(report.target.attempt.status)})
                      </span>
                    )}
                  </div>
                  <StatusBadge value={report.status} tone={TONE[report.status]} />
                </div>
                {report.details && (
                  <p className="mt-2 text-sm whitespace-pre-line">“{report.details}”</p>
                )}
                <p className="mt-2 text-xs text-fg-subtle">
                  Reported by @{report.reporter?.username ?? "deleted"} ·{" "}
                  {formatDateTime(report.createdAt)}
                  {report.relatedReports > 0 &&
                    ` · ${String(report.relatedReports)} other report(s) about this`}
                  {report.resolvedBy &&
                    ` · ${label(report.status)} by @${report.resolvedBy.username} ${formatDateTime(report.resolvedAt)}`}
                </p>
                {report.resolutionNote && (
                  <p className="mt-1 text-xs text-fg-muted">Note: {report.resolutionNote}</p>
                )}
                {canResolve && <Resolve report={report} />}
              </li>
            ))}
          </ul>
          <Pager pagination={reports.data.pagination} page={page} onPage={setPage} />
        </>
      )}
    </div>
  );
}
