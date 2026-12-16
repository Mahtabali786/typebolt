"use client";

import type { KeyStat } from "@typinglab/shared";

import { ButtonLink } from "@/components/ui/button";
import { cx } from "@/lib/cx";

import { drillKeys, practiceHref } from "../lib/insights";

/**
 * Under the result's keyboard: the letters this test showed up as weakest, and the way to
 * drills built around them (the practice page's plan for those keys). Visitors practise
 * too, without saving. Nothing shows when no letter stood out.
 */
export function PracticeKeysCard({
  keyStats,
  signedIn,
  minutes,
}: {
  keyStats: Record<string, KeyStat>;
  signedIn: boolean;
  /** The test's length: turns the errors on these keys into the speed they cost. */
  minutes?: number;
}) {
  const keys = drillKeys(keyStats);
  if (keys.length === 0) return null;
  const href = practiceHref(keys);

  const named = keys.map((key) => key.key.toUpperCase());
  // What the mistakes on these keys cost: each wrong character is one not counted in the
  // net speed (5 characters a word), so clean presses on them would have added this much.
  const chosen = new Set(keys.map((key) => key.key));
  const errors = Object.entries(keyStats)
    .filter(([key]) => chosen.has(key.toLowerCase()))
    .reduce((sum, [, stat]) => sum + stat.errors, 0);
  const gain = minutes && minutes > 0 ? Math.round(errors / 5 / minutes) : 0;
  const listed =
    named.length > 1 ? `${named.slice(0, -1).join(", ")} and ${named.at(-1) ?? ""}` : named[0];

  return (
    <aside
      // Revealed with the rest of the result (ResultView animates [data-enter]).
      data-enter
      aria-labelledby="practice-keys-heading"
      className="flex flex-col gap-4 rounded-2xl border border-accent/25 bg-accent-soft/50 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
    >
      <div className="flex min-w-0 flex-col gap-3">
        <div>
          <h3 id="practice-keys-heading" className="text-base font-semibold">
            Practise your weakest keys
          </h3>
          <p className="mt-1 text-sm text-fg-muted">
            A short drill packed with words that use {listed}, then an accuracy pass on the same{" "}
            {keys.length === 1 ? "key" : "keys"}.
          </p>
        </div>
        <ul className="flex flex-wrap gap-2 text-xs" aria-label="Keys in the drill">
          {keys.map((key) => (
            <li
              key={key.key}
              className="flex items-center gap-1.5 rounded-lg border border-border bg-surface py-1 ps-1 pe-2.5 tabular-nums"
            >
              <span
                className={cx(
                  "grid size-5 place-items-center rounded border text-[11px] font-semibold uppercase",
                  key.reason === "errors"
                    ? "border-error/40 bg-error/10 text-error"
                    : "border-accent/40 bg-accent-soft text-accent",
                )}
              >
                {key.key}
              </span>
              <span className="text-fg-muted">{key.detail}</span>
            </li>
          ))}
          {gain >= 1 && (
            <li
              className="flex items-center rounded-lg border border-border bg-surface px-2.5 py-1 text-fg-muted"
              title="The speed the mistakes on these keys cost in this test"
            >
              Up to <span className="mx-1 font-semibold text-fg">+{gain} wpm</span> back
            </li>
          )}
        </ul>
      </div>
      <div className="flex shrink-0 flex-col items-stretch gap-1.5 sm:items-end">
        <ButtonLink href={href} className="w-full gap-1.5 sm:w-auto">
          Practise these keys →
        </ButtonLink>
        <p className="text-center text-xs text-fg-muted sm:text-end">
          About 2 minutes · {signedIn ? "adapts to your level" : "no account needed"}
        </p>
      </div>
    </aside>
  );
}
