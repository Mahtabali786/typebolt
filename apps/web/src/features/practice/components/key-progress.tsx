"use client";

import { keyIsReady, type KeyBenchmark, type RatedKey } from "@typinglab/shared";

import { keyChange, readiness } from "../lib/key-progress";
import { Rating } from "./key-performance";

const SHOWN = 4;
const round = (value: number) => String(Math.round(value));

/** What has changed: keys ready for the benchmark, the ones that improved, and what is left. */
export function KeyProgress({
  rated,
  benchmark,
  loading,
}: {
  rated: readonly RatedKey[];
  benchmark: KeyBenchmark;
  loading: boolean;
}) {
  const now = readiness(rated, benchmark);
  const improved = rated
    .flatMap((key) => {
      const change = keyChange(key);
      return change?.direction === "better" && key.previous
        ? [{ key, change, before: key.previous }]
        : [];
    })
    .sort((a, b) => b.change.accuracy - a.change.accuracy);
  const left = rated.filter((key) => !keyIsReady(key));
  const percent = now.total > 0 ? (now.ready / now.total) * 100 : 0;
  return (
    <section className="pr-card flex flex-col gap-4 p-5" aria-labelledby="progress-heading">
      <h2 id="progress-heading" className="pr-title text-xl">
        Key progress
      </h2>
      {loading ? (
        <div className="h-40 animate-pulse rounded-lg bg-surface-muted" aria-hidden="true" />
      ) : now.total === 0 ? (
        <p className="py-8 text-center text-sm text-fg-muted">
          Your progress starts with your first test.
        </p>
      ) : (
        <>
          <div>
            <p className="text-sm">
              <span className="pr-title text-2xl tabular-nums">
                {now.ready} of {now.total}
              </span>{" "}
              keys ready for {benchmark.wpm} wpm
            </p>
            <span
              className="pr-bar mt-2"
              role="meter"
              aria-label={`Keys ready for ${String(benchmark.wpm)} wpm`}
              aria-valuemin={0}
              aria-valuemax={now.total}
              aria-valuenow={now.ready}
            >
              <span style={{ width: `${String(percent)}%` }} />
            </span>
            {now.compared > 0 && now.comparedNow !== now.comparedBefore && (
              <p className="mt-1.5 text-xs text-fg-muted">
                Of the {now.compared} with earlier typing to compare, {now.comparedNow}{" "}
                {now.comparedNow === 1 ? "is" : "are"} ready now; {now.comparedBefore}{" "}
                {now.comparedBefore === 1 ? "was" : "were"} before.
              </p>
            )}
          </div>
          <div>
            <h3 className="text-sm font-semibold">Improved</h3>
            {improved.length === 0 ? (
              <p className="mt-1 text-xs text-fg-muted">
                No clear gains yet. Keep testing: each key is compared with your typing before.
              </p>
            ) : (
              <ul className="mt-1.5 flex flex-col gap-1.5 text-sm">
                {improved.slice(0, SHOWN).map(({ key, before }) => (
                  <li key={key.key} className="flex items-center gap-3 tabular-nums">
                    <kbd className="pr-key-small">{key.key.toUpperCase()}</kbd>
                    <span>
                      {round(before.accuracy)}% → {round(key.current.accuracy)}%
                    </span>
                    <span className="text-fg-muted">
                      {round(before.responseMs)} → {round(key.current.responseMs)} ms
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <h3 className="text-sm font-semibold">Still to practise</h3>
            {left.length === 0 ? (
              <p className="mt-1 text-xs text-fg-muted">
                Nothing at this speed. Try a higher target.
              </p>
            ) : (
              <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-2">
                {left.slice(0, SHOWN * 2).map((key) => (
                  <li key={key.key} className="flex items-center gap-1.5 text-xs">
                    <kbd className="pr-key-small">{key.key.toUpperCase()}</kbd>
                    <Rating rating={key.rating} />
                  </li>
                ))}
                {left.length > SHOWN * 2 && (
                  <li className="self-center text-xs text-fg-muted">
                    and {left.length - SHOWN * 2} more
                  </li>
                )}
              </ul>
            )}
          </div>
        </>
      )}
    </section>
  );
}
