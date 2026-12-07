import type { RacePlayer } from "@typinglab/shared";

import { cx } from "@/lib/cx";

import { formatDelta, OUTCOME_LABELS } from "../lib/race";

/** Final standings, ranked by the server from the scored submissions. */
export function RaceResults({ players, me }: { players: RacePlayer[]; me: string | undefined }) {
  const ranked = [...players].sort(
    (a, b) => (a.place ?? Number.MAX_SAFE_INTEGER) - (b.place ?? Number.MAX_SAFE_INTEGER),
  );
  const rated = players.some((player) => player.rating !== null);
  return (
    <table className="w-full text-sm">
      <thead className="text-xs text-fg-muted">
        <tr>
          <th className="py-2 text-start font-medium">Place</th>
          <th className="py-2 text-start font-medium">Player</th>
          <th className="py-2 text-end font-medium">WPM</th>
          <th className="py-2 text-end font-medium">Accuracy</th>
          <th className="py-2 text-end font-medium">Result</th>
          {rated && <th className="py-2 text-end font-medium">Rating</th>}
        </tr>
      </thead>
      <tbody className="divide-y divide-border">
        {ranked.map((player) => (
          <tr key={player.username} className={cx(player.username === me && "font-semibold")}>
            <td className="py-2 tabular-nums">{player.place ?? "–"}</td>
            <td className="py-2">{player.displayName}</td>
            <td className="py-2 text-end tabular-nums">
              {player.result ? Math.round(player.result.wpm) : "–"}
            </td>
            <td className="py-2 text-end tabular-nums">
              {player.result ? `${player.result.accuracy.toFixed(1)}%` : "–"}
            </td>
            <td className="py-2 text-end text-fg-muted">
              {player.result && !player.result.verified
                ? "Not verified"
                : player.outcome
                  ? OUTCOME_LABELS[player.outcome]
                  : "–"}
            </td>
            {rated && (
              <td className="py-2 text-end tabular-nums">
                {player.rating ? (
                  <>
                    {Math.round(player.rating.after)}{" "}
                    <span className={player.rating.delta >= 0 ? "text-success" : "text-error"}>
                      ({formatDelta(player.rating.delta)})
                    </span>
                  </>
                ) : (
                  "–"
                )}
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
