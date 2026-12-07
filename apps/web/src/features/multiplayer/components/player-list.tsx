import type { RacePlayer } from "@typinglab/shared";

import { Avatar } from "@/components/ui/avatar";
import { cx } from "@/lib/cx";

interface PlayerListProps {
  players: RacePlayer[];
  maxPlayers: number;
  me: string | undefined;
  /** Progress bars during the race; readiness in the lobby. */
  view: "lobby" | "race";
}

export function PlayerList({ players, maxPlayers, me, view }: PlayerListProps) {
  return (
    <section aria-label="Players" className="flex flex-col gap-2">
      <h2 className="text-sm font-medium text-fg-muted">
        Players {players.filter((player) => player.outcome !== "LEFT").length}/{maxPlayers}
      </h2>
      <ul className="flex flex-col gap-2">
        {players.map((player) => (
          <li
            key={player.username}
            className={cx(
              "flex items-center gap-3 rounded-lg border border-border bg-surface px-3 py-2",
              player.username === me && "border-accent/50",
              player.outcome === "LEFT" && "opacity-50",
            )}
          >
            <Avatar name={player.displayName} url={player.avatarUrl} size="sm" />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex items-center gap-2 text-sm">
                <span className="truncate font-medium">{player.displayName}</span>
                {player.username === me && <span className="text-xs text-fg-muted">(you)</span>}
                {player.isHost && (
                  <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs text-accent">
                    Host
                  </span>
                )}
                {!player.connected && player.outcome !== "LEFT" && (
                  <span className="text-xs text-warning">Reconnecting…</span>
                )}
              </div>
              {view === "race" && (
                <div
                  role="progressbar"
                  aria-label={`${player.displayName}'s progress`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(player.progress * 100)}
                  className="h-1.5 overflow-hidden rounded-full bg-surface-muted"
                >
                  <div
                    className="h-full rounded-full bg-accent transition-[width] duration-300"
                    style={{ width: `${String(Math.round(player.progress * 100))}%` }}
                  />
                </div>
              )}
            </div>
            {view === "lobby" ? (
              <span
                className={cx(
                  "text-xs font-medium",
                  player.ready ? "text-success" : "text-fg-muted",
                )}
              >
                {player.ready ? "Ready" : "Not ready"}
              </span>
            ) : player.result ? (
              <span className="text-sm font-semibold tabular-nums">
                {Math.round(player.result.wpm)} wpm
              </span>
            ) : player.outcome === "LEFT" ? (
              <span className="text-xs text-fg-muted">Left</span>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
