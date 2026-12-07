"use client";

import { hasPermission, USER_ROLES, type UserRole } from "@typinglab/shared";
import Link from "next/link";
import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/features/auth/api";
import { errorMessage } from "@/lib/api-client";

import { useAdminUser, useUserAction } from "../api";
import { ConfirmForm } from "./confirm-form";
import { formatDateTime, Panel, StatusBadge } from "./ui";
import { STATUS_TONE } from "./users-view";

type Dialog = "suspend" | "reactivate" | "role" | null;

/** One account: identity, activity counts, staff history and the actions the role allows. */
export function UserDetail({ id }: { id: string }) {
  const { user: me } = useAuth();
  const detail = useAdminUser(id);
  const action = useUserAction(id);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [role, setRole] = useState<UserRole>("USER");

  if (detail.isPending) return <Spinner />;
  if (detail.error) return <Alert tone="error">{errorMessage(detail.error)}</Alert>;
  const user = detail.data;
  const myRole = me?.role ?? "USER";
  const self = me?.id === user.id;
  const canModerate =
    !self &&
    user.status !== "DELETED" &&
    hasPermission(myRole, "users.moderate") &&
    (user.role === "USER" || hasPermission(myRole, "users.roles"));
  const canChangeRole = !self && user.status !== "DELETED" && hasPermission(myRole, "users.roles");
  const close = () => {
    setDialog(null);
    action.reset();
  };
  const done = { onSuccess: close };

  return (
    <div className="flex flex-col gap-5">
      <Link href="/admin/users" className="text-sm text-fg-muted hover:text-fg">
        ← All users
      </Link>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Avatar name={user.displayName} url={user.avatarUrl} size="lg" />
          <div>
            <h1 className="text-xl font-semibold">{user.displayName}</h1>
            <p className="text-sm text-fg-muted">
              @{user.username} · {user.role.toLowerCase()} ·{" "}
              <StatusBadge value={user.status} tone={STATUS_TONE[user.status]} />
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {canModerate && user.status === "ACTIVE" && (
            <Button
              variant="danger"
              className="h-8 text-xs"
              onClick={() => {
                setDialog("suspend");
              }}
            >
              Suspend
            </Button>
          )}
          {canModerate && user.status === "SUSPENDED" && (
            <Button
              variant="secondary"
              className="h-8 text-xs"
              onClick={() => {
                setDialog("reactivate");
              }}
            >
              Reactivate
            </Button>
          )}
          {canChangeRole && (
            <Button
              variant="secondary"
              className="h-8 text-xs"
              onClick={() => {
                setRole(user.role);
                setDialog("role");
              }}
            >
              Change role
            </Button>
          )}
          {user.visibility === "PUBLIC" && user.status === "ACTIVE" && (
            <Link
              href={`/u/${user.username}`}
              className="self-center text-xs text-accent hover:underline"
            >
              Public profile
            </Link>
          )}
        </div>
      </header>

      {dialog === "suspend" && (
        <ConfirmForm
          title={`Suspend @${user.username}`}
          description="They are signed out everywhere and can't sign in until reactivated. Their results stay."
          confirmText={user.username}
          actionLabel="Suspend account"
          danger
          pending={action.isPending}
          error={action.error}
          onCancel={close}
          onSubmit={({ reason, confirm }) => {
            action.mutate({ kind: "suspend", body: { reason, confirmUsername: confirm } }, done);
          }}
        />
      )}
      {dialog === "reactivate" && (
        <ConfirmForm
          title={`Reactivate @${user.username}`}
          description="They can sign in again."
          actionLabel="Reactivate"
          pending={action.isPending}
          error={action.error}
          onCancel={close}
          onSubmit={({ reason }) => {
            action.mutate({ kind: "reactivate", body: { reason } }, done);
          }}
        />
      )}
      {dialog === "role" && (
        <div className="flex flex-col gap-2">
          <Select
            aria-label="New role"
            value={role}
            options={USER_ROLES.map((value) => ({ value, label: value.toLowerCase() }))}
            onChange={setRole}
          />
          <ConfirmForm
            title={`Make @${user.username} ${role.toLowerCase()}`}
            description="Moderators can review reports and suspend players; administrators can do everything."
            confirmText={user.username}
            actionLabel="Change role"
            pending={action.isPending}
            error={action.error}
            onCancel={close}
            onSubmit={({ reason, confirm }) => {
              action.mutate(
                { kind: "role", body: { role, reason, confirmUsername: confirm } },
                done,
              );
            }}
          />
        </div>
      )}

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Joined", formatDateTime(user.createdAt)],
          ["Last active", formatDateTime(user.lastActiveAt)],
          ["Email verified", user.emailVerified ? "Yes" : "No"],
          ["Profile", user.visibility.toLowerCase()],
          ["Tests completed", String(user.stats.testsCompleted)],
          ["Flagged tests", String(user.stats.flaggedTests)],
          ["Races", String(user.stats.races)],
          [
            "Reports (open)",
            `${String(user.stats.reportsAgainst)} (${String(user.stats.openReportsAgainst)})`,
          ],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-border p-3">
            <dt className="text-xs text-fg-muted">{label}</dt>
            <dd className="mt-0.5 text-sm font-medium">{value}</dd>
          </div>
        ))}
      </dl>

      <Panel title="Staff actions on this account">
        {user.history.length === 0 ? (
          <p className="text-sm text-fg-muted">None.</p>
        ) : (
          <ul className="divide-y divide-border text-sm">
            {user.history.map((entry) => (
              <li key={entry.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span>
                  <span className="font-medium">{entry.action}</span>{" "}
                  <span className="text-fg-muted">by @{entry.actor?.username ?? "deleted"}</span>
                  {typeof entry.metadata === "object" &&
                    entry.metadata !== null &&
                    "reason" in entry.metadata && (
                      <span className="block text-xs text-fg-muted">
                        “{String(entry.metadata.reason)}”
                      </span>
                    )}
                </span>
                <span className="text-xs text-fg-subtle">{formatDateTime(entry.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
