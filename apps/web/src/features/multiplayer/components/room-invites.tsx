"use client";

import { LANGUAGES, type OnlineFriend, type RoomInviteEvent } from "@typinglab/shared";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import type { AppSocket } from "@/lib/socket";

import { invitePath, raceErrorMessage, unwrapAck } from "../lib/race";

/** How long an invitation stays on screen. */
const INVITE_SHOW_MS = 30_000;

/**
 * Friends who are online, each with an Invite button. Shown in a room's lobby to signed-in
 * players; refreshed every 15 s while open.
 */
export function InviteFriends({ socket, code }: { socket: AppSocket; code: string }) {
  const [friends, setFriends] = useState<OnlineFriend[] | null>(null);
  const [sent, setSent] = useState<Record<string, string>>({});
  useEffect(() => {
    let cancelled = false;
    const load = () => {
      socket.emitWithAck("friends:online", {}).then(
        (ack) => {
          if (!cancelled && ack.ok) setFriends(ack.data);
        },
        () => undefined,
      );
    };
    load();
    const timer = window.setInterval(load, 15_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [socket]);
  const invite = useCallback(
    (username: string) => {
      setSent((current) => ({ ...current, [username]: "sending" }));
      socket.emitWithAck("room:invite", { username }).then(
        (ack) => {
          try {
            unwrapAck(ack);
            setSent((current) => ({ ...current, [username]: "sent" }));
          } catch (error) {
            setSent((current) => ({ ...current, [username]: raceErrorMessage(error) }));
          }
        },
        (error: unknown) => {
          setSent((current) => ({ ...current, [username]: raceErrorMessage(error) }));
        },
      );
    },
    [socket],
  );
  if (friends === null) return null;
  const others = friends.filter((friend) => friend.room !== code);
  return (
    <section aria-label="Invite friends" className="flex flex-col gap-2 text-sm">
      <h2 className="text-xs font-semibold tracking-wide text-fg-muted uppercase">
        Friends online
      </h2>
      {others.length === 0 ? (
        <p className="text-fg-muted">
          No friends online right now.{" "}
          <Link href="/friends" className="text-accent hover:underline">
            Find friends
          </Link>{" "}
          or share the room link.
        </p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {others.map((friend) => {
            const state = sent[friend.username];
            return (
              <li
                key={friend.username}
                className="flex items-center gap-2 rounded-full border border-border py-1 ps-3 pe-1"
              >
                <span className="size-2 rounded-full bg-success" aria-hidden="true" />
                <span className="font-medium">{friend.displayName}</span>
                <button
                  type="button"
                  disabled={state === "sending" || state === "sent"}
                  title={state && state !== "sending" && state !== "sent" ? state : undefined}
                  onClick={() => {
                    invite(friend.username);
                  }}
                  className="rounded-full bg-accent px-3 py-0.5 text-xs font-semibold text-accent-fg disabled:opacity-60"
                >
                  {state === "sent" ? "Invited ✓" : state === "sending" ? "…" : "Invite"}
                </button>
                {state && state !== "sending" && state !== "sent" && (
                  <span className="pe-2 text-xs text-error">{state}</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** Invitations from friends, at the top right; each shows for 30 s or until dismissed. */
export function InviteNotices({ socket, current }: { socket: AppSocket; current?: string }) {
  const [invites, setInvites] = useState<RoomInviteEvent[]>([]);
  useEffect(() => {
    const onInvite = (event: RoomInviteEvent) => {
      if (event.code === current) return;
      setInvites((list) => [
        ...list.filter((invite) => invite.from.username !== event.from.username),
        event,
      ]);
      window.setTimeout(() => {
        setInvites((list) => list.filter((invite) => invite !== event));
      }, INVITE_SHOW_MS);
    };
    socket.on("room:invited", onInvite);
    return () => {
      socket.off("room:invited", onInvite);
    };
  }, [socket, current]);
  if (invites.length === 0) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-20 right-4 z-50 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2"
    >
      {invites.map((invite) => (
        <div
          key={`${invite.from.username}-${String(invite.at)}`}
          className="flex flex-col gap-2 rounded-(--radius-card) border border-accent/50 bg-surface p-4 shadow-lg"
        >
          <p className="text-sm">
            <span className="font-semibold">{invite.from.displayName}</span> invited you to race ·{" "}
            {LANGUAGES[invite.language].name}
          </p>
          <div className="flex gap-2">
            <Link
              href={invitePath(invite.code)}
              className="rounded-md bg-accent px-3 py-1 text-sm font-semibold text-accent-fg"
            >
              Join
            </Link>
            <button
              type="button"
              onClick={() => {
                setInvites((list) => list.filter((item) => item !== invite));
              }}
              className="rounded-md px-3 py-1 text-sm text-fg-muted hover:bg-surface-muted"
            >
              Not now
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
