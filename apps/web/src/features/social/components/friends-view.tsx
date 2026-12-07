"use client";

import type { SocialUser } from "@typinglab/shared";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { errorMessage } from "@/lib/api-client";

import {
  useBlockedUsers,
  useFriendRequests,
  useFriends,
  useSocialAction,
  type SocialAction,
} from "../api";

function Person({ user, children }: { user: SocialUser; children?: ReactNode }) {
  return (
    <li className="flex items-center justify-between gap-3 py-2.5">
      <Link href={`/u/${user.username}`} className="flex items-center gap-3 hover:text-accent">
        <Avatar name={user.displayName} url={user.avatarUrl} size="sm" />
        <span className="text-sm">
          <span className="font-medium">{user.displayName}</span>
          <span className="text-fg-muted"> @{user.username}</span>
        </span>
      </Link>
      <div className="flex gap-2">{children}</div>
    </li>
  );
}

function ActionButton({
  action,
  username,
  label,
  variant = "secondary",
}: {
  action: SocialAction;
  username: string;
  label: string;
  variant?: "primary" | "secondary" | "ghost";
}) {
  const social = useSocialAction();
  return (
    <Button
      variant={variant}
      className="h-8 text-xs"
      pending={social.isPending}
      onClick={() => {
        social.mutate({ action, username });
      }}
    >
      {label}
    </Button>
  );
}

function AddFriend() {
  const [username, setUsername] = useState("");
  const social = useSocialAction();
  return (
    <form
      className="flex items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        const name = username.trim().replace(/^@/, "").toLowerCase();
        if (!name) return;
        social.mutate(
          { action: "request", username: name },
          {
            onSuccess: () => {
              setUsername("");
            },
          },
        );
      }}
    >
      <div className="max-w-xs flex-1">
        <TextField
          label="Add a friend by username"
          value={username}
          autoComplete="off"
          onChange={(event) => {
            setUsername(event.target.value);
          }}
          error={social.error ? errorMessage(social.error) : undefined}
        />
      </div>
      <Button type="submit" pending={social.isPending} className="mb-px">
        Send request
      </Button>
    </form>
  );
}

/** Friends, pending requests (both ways) and blocked users. */
export function FriendsView() {
  const friends = useFriends();
  const requests = useFriendRequests();
  const blocked = useBlockedUsers();

  const error = friends.error ?? requests.error ?? blocked.error;
  if (error) return <Alert tone="error">{errorMessage(error)}</Alert>;
  if (!friends.data || !requests.data || !blocked.data) return <Spinner />;

  const incoming = requests.data.filter((request) => request.direction === "incoming");
  const outgoing = requests.data.filter((request) => request.direction === "outgoing");
  const friendList = friends.data;
  const blockedList = blocked.data;

  return (
    <div className="flex flex-col gap-10">
      <AddFriend />

      {incoming.length > 0 && (
        <section>
          <h2 className="text-sm font-semibold">Requests for you</h2>
          <ul className="divide-y divide-border">
            {incoming.map((request) => (
              <Person key={request.username} user={request}>
                <ActionButton
                  action="accept"
                  username={request.username}
                  label="Accept"
                  variant="primary"
                />
                <ActionButton action="decline" username={request.username} label="Decline" />
              </Person>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="text-sm font-semibold">Friends ({friendList.length})</h2>
        {friendList.length === 0 ? (
          <p className="mt-2 text-sm text-fg-muted">
            No friends yet. Add someone by username, or from their profile.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {friendList.map((friend) => (
              <Person key={friend.username} user={friend}>
                <ActionButton
                  action="unfriend"
                  username={friend.username}
                  label="Remove"
                  variant="ghost"
                />
              </Person>
            ))}
          </ul>
        )}
      </section>

      {outgoing.length > 0 && (
        <section>
          <h2 className="text-sm font-semibold">Sent requests</h2>
          <ul className="divide-y divide-border">
            {outgoing.map((request) => (
              <Person key={request.username} user={request}>
                <ActionButton action="decline" username={request.username} label="Cancel" />
              </Person>
            ))}
          </ul>
        </section>
      )}

      {blockedList.length > 0 && (
        <section>
          <h2 className="text-sm font-semibold">Blocked</h2>
          <ul className="divide-y divide-border">
            {blockedList.map((user) => (
              <Person key={user.username} user={user}>
                <ActionButton action="unblock" username={user.username} label="Unblock" />
              </Person>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
