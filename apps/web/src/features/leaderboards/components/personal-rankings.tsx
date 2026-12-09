"use client";

import { usePersonalRankings } from "../api";

/** The viewer's standing on the main boards, as tiles. */
export function PersonalRankings() {
  const rankings = usePersonalRankings();
  if (!rankings.data) return null;
  return (
    <section aria-labelledby="my-rankings" className="flex flex-col gap-3">
      <h2 id="my-rankings" className="text-sm font-semibold text-fg-muted">
        Your rankings
      </h2>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {rankings.data.map((ranking) => {
          const percentile =
            ranking.rank === null || ranking.total === 0
              ? null
              : Math.max(1, Math.ceil((ranking.rank / ranking.total) * 100));
          return (
            <div
              key={ranking.board}
              className="rounded-2xl bg-surface px-4 py-3 shadow-sm ring-1 ring-border/60"
            >
              <dt className="text-[11px] font-medium tracking-wide text-fg-muted uppercase">
                {ranking.label}
              </dt>
              <dd className="mt-1">
                {ranking.rank === null ? (
                  <span className="text-sm text-fg-muted">Unranked</span>
                ) : (
                  <>
                    <p className="text-2xl font-bold tabular-nums">
                      #{ranking.rank}
                      <span className="ms-1 text-sm font-normal text-fg-muted">
                        of {ranking.total}
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-fg-muted tabular-nums">
                      {percentile !== null && `Top ${String(percentile)}%`}
                      {ranking.value !== null && ` · ${String(ranking.value)} ${ranking.unit}`}
                    </p>
                  </>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
