"use client";

import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";
import { errorMessage } from "@/lib/api-client";

import { useAuditLog } from "../api";
import { formatDateTime, PageTitle, Pager } from "./ui";

/** Every privileged action, newest first. */
export function AuditView() {
  const [action, setAction] = useState("");
  const [targetType, setTargetType] = useState("");
  const [page, setPage] = useState(1);
  const log = useAuditLog({
    action: action.trim(),
    targetType: targetType.trim(),
    page,
    pageSize: 50,
  });

  return (
    <div className="flex flex-col gap-4">
      <PageTitle
        title="Audit log"
        description="Every staff action, with who did it and why. Entries can't be edited."
      />
      <div className="flex flex-wrap gap-2">
        <input
          aria-label="Action"
          placeholder="Action, e.g. user.suspend"
          className="h-9 rounded-lg border border-border bg-surface px-3 text-sm"
          value={action}
          onChange={(event) => {
            setAction(event.target.value);
            setPage(1);
          }}
        />
        <input
          aria-label="Target type"
          placeholder="Target type, e.g. user"
          className="h-9 rounded-lg border border-border bg-surface px-3 text-sm"
          value={targetType}
          onChange={(event) => {
            setTargetType(event.target.value);
            setPage(1);
          }}
        />
      </div>
      {log.isPending ? (
        <Spinner />
      ) : log.error ? (
        <Alert tone="error">{errorMessage(log.error)}</Alert>
      ) : (
        <>
          <table className="w-full text-sm">
            <thead className="text-xs text-fg-muted">
              <tr>
                <th className="py-1.5 text-start font-medium">When</th>
                <th className="py-1.5 text-start font-medium">Who</th>
                <th className="py-1.5 text-start font-medium">Action</th>
                <th className="py-1.5 text-start font-medium">Target</th>
                <th className="py-1.5 text-start font-medium">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border align-top">
              {log.data.items.map((entry) => (
                <tr key={entry.id}>
                  <td className="py-1.5 whitespace-nowrap text-fg-muted">
                    {formatDateTime(entry.createdAt)}
                  </td>
                  <td className="py-1.5">@{entry.actor?.username ?? "deleted"}</td>
                  <td className="py-1.5 font-mono text-xs">{entry.action}</td>
                  <td className="py-1.5 text-xs text-fg-muted">{entry.targetType}</td>
                  <td className="max-w-md py-1.5 font-mono text-xs break-all text-fg-muted">
                    {entry.metadata === null ? "" : JSON.stringify(entry.metadata)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pager pagination={log.data.pagination} page={page} onPage={setPage} />
        </>
      )}
    </div>
  );
}
