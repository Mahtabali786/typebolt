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
}: {
  keyStats: Record<string, KeyStat>;
  signedIn: boolean;
}) {
  const keys = drillKeys(keyStats);
  if (keys.length === 0) return null;
  const href = practiceHref(keys);

  return (
    <aside
      // Revealed with the rest of the result (ResultView animates [data-enter]).
      data-enter
      aria-labelledby="practice-keys-heading"
      className="flex flex-col gap-5 rounded-(--radius-card) border border-accent/30 bg-accent-soft/40 p-5 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex min-w-0 flex-col gap-3">
        <div>
          <h3 id="practice-keys-heading" className="text-base font-semibold">
            Practise your weakest keys
          </h3>
          <p className="mt-0.5 text-sm text-fg-muted">
            A short drill packed with words that use these keys, then an accuracy pass on the same
            keys.
          </p>
        </div>
        <ul className="flex flex-wrap gap-2" aria-label="Weakest keys in this test">
          {keys.map((key) => (
            <li
              key={key.key}
              className="flex items-center gap-2 rounded-lg border border-border bg-surface py-1 ps-1 pe-2.5"
            >
              <kbd
                className={cx(
                  "flex size-7 items-center justify-center rounded-md border font-mono text-sm font-semibold uppercase",
                  key.reason === "errors"
                    ? "border-error/40 bg-error/10 text-error"
                    : "border-accent/40 bg-accent-soft text-accent",
                )}
              >
                {key.key}
              </kbd>
              <span className="text-xs text-fg-muted tabular-nums">{key.detail}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex shrink-0 flex-col items-stretch gap-1.5 sm:items-end">
        <ButtonLink href={href} className="w-full sm:w-auto">
          Practise these keys →
        </ButtonLink>
        <span className="text-center text-xs text-fg-muted sm:text-end">
          {signedIn
            ? "About 2 minutes · adapts to your level"
            : "No account needed · about 2 minutes"}
        </span>
      </div>
    </aside>
  );
}
