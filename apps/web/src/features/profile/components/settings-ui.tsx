import type { ReactNode } from "react";

import { Spinner } from "@/components/ui/spinner";
import { errorMessage } from "@/lib/api-client";

export function SettingsPage({
  title,
  description,
  status,
  children,
}: {
  title: string;
  description?: string;
  status?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-8">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          {description && <p className="mt-1 text-sm text-fg-muted">{description}</p>}
        </div>
        {status}
      </header>
      {children}
    </div>
  );
}

export function SettingsSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-(--radius-card) border border-border bg-surface">
      <h2 className="border-b border-border px-5 py-3 text-sm font-semibold">{title}</h2>
      <div className="divide-y divide-border">{children}</div>
    </section>
  );
}

export function SettingRow({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4">
      <div className="min-w-48">
        <p className="text-sm font-medium">{label}</p>
        {description && <p className="mt-0.5 text-xs text-fg-muted">{description}</p>}
      </div>
      {children}
    </div>
  );
}

/** "Changes save automatically" indicator for auto-saving pages. */
export function SaveStatus({
  isPending,
  isSuccess,
  error,
}: {
  isPending: boolean;
  isSuccess: boolean;
  error: unknown;
}) {
  if (isPending) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-fg-muted" aria-live="polite">
        <Spinner className="size-3" /> Saving…
      </span>
    );
  }
  if (error) {
    return (
      <span className="text-xs text-error" role="alert">
        Not saved: {errorMessage(error)}
      </span>
    );
  }
  return (
    <span className="text-xs text-fg-muted" aria-live="polite">
      {isSuccess ? "Saved" : "Changes save automatically"}
    </span>
  );
}

export function SettingsSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading settings">
      {[0, 1, 2].map((index) => (
        <div key={index} className="h-24 animate-pulse rounded-(--radius-card) bg-surface-muted" />
      ))}
    </div>
  );
}

export function LoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <div className="rounded-(--radius-card) border border-error/30 bg-error/8 p-5 text-sm">
      <p className="text-error">Couldn&apos;t load this page: {errorMessage(error)}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-2 font-medium text-accent hover:underline"
      >
        Try again
      </button>
    </div>
  );
}
