"use client";

import { usePersonalRankings } from "../api";

/** The viewer's standing on the main boards. */
export function PersonalRankings() {
  const rankings = usePersonalRankings();
  if (!rankings.data) return null;
  return (
    <section aria-labelledby="my-rankings" className="rounded-xl border border-border p-4">
      <h2 id="my-rankings" className="mb-3 text-sm font-semibold">
        Your rankings
      </h2>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {rankings.data.map((ranking) => (
          <div key={ranking.board}>
            <dt className="text-xs text-fg-muted">{ranking.label}</dt>
            <dd className="text-sm">
              {ranking.rank === null ? (
                <span className="text-fg-muted">Unranked</span>
              ) : (
                <>
                  <span className="font-semibold">#{ranking.rank}</span>
                  <span className="text-fg-muted"> of {ranking.total}</span>
                  {ranking.value !== null && (
                    <span className="text-fg-muted">
                      {" "}
                      · {ranking.value} {ranking.unit}
                    </span>
                  )}
                </>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
