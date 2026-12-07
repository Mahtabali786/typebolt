"use client";

import { USER_ROLES, USER_STATUSES, type UserRole, type UserStatus } from "@typinglab/shared";
import Link from "next/link";
import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Select } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { errorMessage } from "@/lib/api-client";

import { useAdminUsers } from "../api";
import { formatDateTime, PageTitle, Pager, StatusBadge } from "./ui";

export const STATUS_TONE = { ACTIVE: "ok", SUSPENDED: "bad", DELETED: "muted" } as const;

/** Search and filter accounts. No email addresses are shown or searchable here. */
export function UsersView() {
  const [q, setQ] = useState("");
  const [role, setRole] = useState<UserRole | "">("");
  const [status, setStatus] = useState<UserStatus | "">("");
  const [sort, setSort] = useState("-createdAt");
  const [page, setPage] = useState(1);
  const users = useAdminUsers({ q, role, status, sort, page, pageSize: 25 });
  const reset = () => {
    setPage(1);
  };

  return (
    <div className="flex flex-col gap-4">
      <PageTitle title="Users" description="Find accounts by username or display name." />
      <div className="flex flex-wrap gap-2">
        <input
          type="search"
          aria-label="Search users"
          placeholder="Username or display name"
          className="h-9 min-w-48 flex-1 rounded-lg border border-border bg-surface px-3 text-sm"
          value={q}
          onChange={(event) => {
            setQ(event.target.value);
            reset();
          }}
        />
        <Select
          aria-label="Role"
          value={role}
          options={[
            { value: "", label: "Any role" },
            ...USER_ROLES.map((value) => ({ value, label: value.toLowerCase() })),
          ]}
          onChange={(value) => {
            setRole(value);
            reset();
          }}
        />
        <Select
          aria-label="Status"
          value={status}
          options={[
            { value: "", label: "Any status" },
            ...USER_STATUSES.map((value) => ({ value, label: value.toLowerCase() })),
          ]}
          onChange={(value) => {
            setStatus(value);
            reset();
          }}
        />
        <Select
          aria-label="Sort"
          value={sort}
          options={[
            { value: "-createdAt", label: "Newest" },
            { value: "createdAt", label: "Oldest" },
            { value: "-lastActiveAt", label: "Recently active" },
            { value: "username", label: "Username" },
          ]}
          onChange={setSort}
        />
      </div>

      {users.isPending ? (
        <Spinner />
      ) : users.error ? (
        <Alert tone="error">{errorMessage(users.error)}</Alert>
      ) : (
        <>
          <table className="w-full text-sm">
            <thead className="text-xs text-fg-muted">
              <tr>
                <th className="py-2 text-start font-medium">User</th>
                <th className="py-2 text-start font-medium">Role</th>
                <th className="py-2 text-start font-medium">Status</th>
                <th className="py-2 text-start font-medium">Joined</th>
                <th className="py-2 text-start font-medium">Last active</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {users.data.items.map((user) => (
                <tr key={user.id}>
                  <td className="py-2">
                    <Link
                      href={`/admin/users/${user.id}`}
                      className="inline-flex items-center gap-2 hover:text-accent"
                    >
                      <Avatar name={user.displayName} url={user.avatarUrl} size="sm" />
                      <span>
                        <span className="font-medium">{user.displayName}</span>{" "}
                        <span className="text-fg-muted">@{user.username}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="py-2">{user.role.toLowerCase()}</td>
                  <td className="py-2">
                    <StatusBadge value={user.status} tone={STATUS_TONE[user.status]} />
                  </td>
                  <td className="py-2 text-fg-muted">{formatDateTime(user.createdAt)}</td>
                  <td className="py-2 text-fg-muted">{formatDateTime(user.lastActiveAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {users.data.items.length === 0 && (
            <p className="text-sm text-fg-muted">No users match these filters.</p>
          )}
          <Pager pagination={users.data.pagination} page={page} onPage={setPage} />
        </>
      )}
    </div>
  );
}
