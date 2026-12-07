import type { RacePlayer } from "@typinglab/shared";

import { Avatar } from "@/components/ui/avatar";
import { cx } from "@/lib/cx";

import { ordinal } from "../lib/race";

interface PlayerListProps {
  players: RacePlayer[];
  maxPlayers: number;
  me: string | undefined;
  /** Live race view (position, progress, speed) or the lobby (readiness). */
  view: "lobby" | "race";
}

function LiveLine({ player }: { player: RacePlayer }) {
  if (player.rejected) return <span className="text-xs text-warning">Progress not verified</span>;
  if (player.outcome === "LEFT") return <span className="text-xs text-fg-muted">Left</span>;
  return (
    <span className="flex items-baseline gap-3 text-xs text-fg-muted tabular-nums">
      <span>
        <span className="text-sm font-semibold text-fg">{player.wpm}</span> wpm
      </span>
      <span>{player.accuracy.toFixed(1)}%</span>
      {player.finished && <span className="font-medium text-success">Finished</span>}
    </span>
  );
}

/** The players: readiness in the lobby; live position, progress, speed and accuracy in a race. */
export function PlayerList({ players, maxPlayers, me, view }: PlayerListProps) {
  const ordered =
    view === "race"
      ? [...players].sort(
          (a, b) =>
            (a.position ?? Number.MAX_SAFE_INTEGER) - (b.position ?? Number.MAX_SAFE_INTEGER),
        )
      : players;
  return (
    <section aria-label="Players" className="flex flex-col gap-2">
      <h2 className="text-sm font-medium text-fg-muted">
        Players {players.filter((player) => player.outcome !== "LEFT").length}/{maxPlayers}
      </h2>
      <ol className="flex flex-col gap-2">
        {ordered.map((player) => (
          <li
            key={player.username}
            className={cx(
              "flex items-center gap-3 rounded-lg border border-border bg-surface px-3 py-2",
              player.username === me && "border-accent/50",
              player.outcome === "LEFT" && "opacity-50",
            )}
          >
            {view === "race" && (
              <span
                className="w-8 shrink-0 text-center text-sm font-semibold tabular-nums"
                aria-label={player.position ? `Position ${String(player.position)}` : "No position"}
              >
                {player.position ? ordinal(player.position) : "–"}
              </span>
            )}
            <Avatar name={player.displayName} url={player.avatarUrl} size="sm" />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex items-center gap-2 text-sm">
                <span className="truncate font-medium">{player.displayName}</span>
                {player.username === me && <span className="text-xs text-fg-muted">(you)</span>}
                {player.isHost && view === "lobby" && (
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
                    className={cx(
                      "h-full rounded-full transition-[width] duration-500",
                      player.finished ? "bg-success" : "bg-accent",
                    )}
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
            ) : (
              <LiveLine player={player} />
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
