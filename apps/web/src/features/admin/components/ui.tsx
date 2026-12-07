"use client";

import type { PaginationMeta } from "@typinglab/shared";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Toggle } from "@/components/ui/toggle";

/** Small building blocks shared by the admin pages. */

export function PageTitle({ title, description }: { title: string; description?: string }) {
  return (
    <div className="mb-5">
      <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
      {description && <p className="mt-1 text-sm text-fg-muted">{description}</p>}
    </div>
  );
}

export function Panel({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-surface p-4">
      {title && <h2 className="mb-3 text-sm font-semibold">{title}</h2>}
      {children}
    </section>
  );
}

export function Pager({
  pagination,
  page,
  onPage,
}: {
  pagination: PaginationMeta | undefined;
  page: number;
  onPage: (page: number) => void;
}) {
  if (!pagination || pagination.totalPages <= 1) {
    return pagination ? (
      <p className="text-xs text-fg-subtle">{pagination.totalItems} total</p>
    ) : null;
  }
  return (
    <div className="flex items-center gap-3 text-sm">
      <Button
        variant="secondary"
        className="h-8 text-xs"
        disabled={page <= 1}
        onClick={() => {
          onPage(page - 1);
        }}
      >
        Previous
      </Button>
      <span className="text-fg-muted">
        Page {page} of {pagination.totalPages} · {pagination.totalItems} total
      </span>
      <Button
        variant="secondary"
        className="h-8 text-xs"
        disabled={page >= pagination.totalPages}
        onClick={() => {
          onPage(page + 1);
        }}
      >
        Next
      </Button>
    </div>
  );
}

export function StatusBadge({
  value,
  tone,
}: {
  value: string;
  tone: "ok" | "warn" | "bad" | "muted";
}) {
  const classes = {
    ok: "bg-success/15 text-success",
    warn: "bg-warning/15 text-warning",
    bad: "bg-error/12 text-error",
    muted: "bg-surface-muted text-fg-muted",
  }[tone];
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${classes}`}>
      {value.toLowerCase().replaceAll("_", " ")}
    </span>
  );
}

export const formatDateTime = (iso: string | null) =>
  iso === null
    ? "–"
    : new Date(iso).toLocaleString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });

/** A switch with its label shown beside it. */
export function Switch({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-3 text-sm">
      <Toggle label={label} checked={checked} onChange={onChange} />
      <span>{label}</span>
    </div>
  );
}
