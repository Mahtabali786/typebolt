"use client";

import { LANGUAGES, type OnlinePlayer } from "@typinglab/shared";
import Link from "next/link";

import { Avatar } from "@/components/ui/avatar";
import { Spinner } from "@/components/ui/spinner";
import { GuestBadge } from "@/features/auth/components/user-menu";
import { cx } from "@/lib/cx";

import { useOnlinePlayers } from "../api";

const STATUS: Record<OnlinePlayer["status"], string> = {
  racing: "Racing",
  waiting: "Waiting to race",
  lobby: "In the lobby",
};

function Person({ player }: { player: OnlinePlayer }) {
  const label =
    player.language && player.status !== "lobby"
      ? `${STATUS[player.status]} · ${LANGUAGES[player.language].name}`
      : STATUS[player.status];
  const body = (
    <>
      <Avatar name={player.displayName} url={player.avatarUrl} size="sm" />
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate text-sm font-medium">{player.displayName}</span>
          {player.guest && <GuestBadge />}
        </span>
        <span
          className={cx(
            "truncate text-xs",
            player.status === "racing" ? "text-success" : "text-fg-muted",
          )}
        >
          {label}
        </span>
      </span>
    </>
  );
  // Guests have no public profile.
  return player.guest ? (
    <li className="flex min-w-0 items-center gap-2.5 py-1.5">{body}</li>
  ) : (
    <li>
      <Link
        href={`/u/${player.username}`}
        className="flex min-w-0 items-center gap-2.5 rounded-lg py-1.5 hover:bg-surface-muted"
      >
        {body}
      </Link>
    </li>
  );
}

/** Who's online: everyone with the multiplayer pages open, racers first. */
export function OnlinePlayers() {
  const online = useOnlinePlayers(true);
  if (online.isPending) return <Spinner />;
  if (online.error) {
    return <p className="text-sm text-fg-muted">The list of players isn&apos;t available.</p>;
  }
  const { players, total } = online.data;
  return (
    <section aria-label="Players online" className="flex flex-col gap-2">
      <ul className="grid grid-cols-1 gap-x-4 sm:grid-cols-2 lg:grid-cols-3">
        {players.map((player) => (
          <Person key={player.username} player={player} />
        ))}
      </ul>
      {total > players.length && (
        <p className="text-xs text-fg-muted">And {total - players.length} more.</p>
      )}
    </section>
  );
}
