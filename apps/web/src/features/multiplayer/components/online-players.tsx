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

/** One player as a small pill: avatar, name and a dot for what they're doing. */
function Person({ player }: { player: OnlinePlayer }) {
  const label =
    player.language && player.status !== "lobby"
      ? `${STATUS[player.status]} · ${LANGUAGES[player.language].name}`
      : STATUS[player.status];
  const body = (
    <>
      <Avatar name={player.displayName} url={player.avatarUrl} size="2xs" />
      <span className="max-w-[9rem] truncate text-xs font-medium">{player.displayName}</span>
      {player.guest && <GuestBadge />}
      <span
        aria-hidden="true"
        className={cx(
          "size-1.5 shrink-0 rounded-full",
          player.status === "racing"
            ? "bg-success"
            : player.status === "waiting"
              ? "bg-warning"
              : "bg-fg-subtle",
        )}
      />
      <span className="sr-only">{label}</span>
    </>
  );
  const pill =
    "inline-flex max-w-full items-center gap-1.5 rounded-full border border-border bg-surface py-0.5 ps-0.5 pe-2.5";
  // Guests have no public profile.
  return (
    <li title={`${player.displayName} · ${label}`}>
      {player.guest ? (
        <span className={pill}>{body}</span>
      ) : (
        <Link
          href={`/u/${player.username}`}
          className={cx(pill, "transition-colors hover:border-accent")}
        >
          {body}
        </Link>
      )}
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
      <ul className="flex flex-wrap gap-1.5">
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
