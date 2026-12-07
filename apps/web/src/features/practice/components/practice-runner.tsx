"use client";

import type { PracticeSession } from "@typinglab/shared";
import { useCallback } from "react";

import { Button } from "@/components/ui/button";
import { IssuedTestRunner } from "@/features/typing/components/issued-test-runner";

/**
 * Plays one server-issued drill. The drill is an ordinary custom-text test, so it runs on
 * the same engine and is submitted, re-scored and integrity-checked like any test; the
 * response carries the drill verdict.
 */
export function PracticeRunner({
  session: drill,
  onNext,
  onExit,
  starting,
}: {
  session: PracticeSession;
  onNext: () => void;
  onExit: () => void;
  starting: boolean;
}) {
  const next = useCallback(() => {
    if (!starting) onNext();
  }, [starting, onNext]);
  const { targets } = drill.drill;

  return (
    <IssuedTestRunner
      test={drill}
      label={drill.drill.title}
      onNext={next}
      nextLabel={starting ? "Preparing…" : "Next drill"}
      inputLabel="Type the drill text shown"
      header={
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium tracking-wide text-accent uppercase">
              Practice · level {drill.drill.level}
            </p>
            <h2 className="text-xl font-semibold">{drill.drill.title}</h2>
            <p className="mt-0.5 text-sm text-fg-muted">{drill.drill.description}</p>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <div className="text-end">
              <p className="text-xs text-fg-muted">Target</p>
              <p className="font-semibold tabular-nums">
                {targets.accuracy.toFixed(1)}%
                {targets.wpm === null ? "" : ` · ${String(targets.wpm)} wpm`}
              </p>
            </div>
            <Button variant="ghost" className="h-8 px-2.5 text-xs" onClick={onExit}>
              ← Back to practice
            </Button>
          </div>
        </div>
      }
      banner={
        drill.drill.focusKeys.length > 0 ? (
          <p className="flex flex-wrap items-center gap-2 text-xs text-fg-muted">
            Focus:
            {drill.drill.focusKeys.map((key) => (
              <kbd
                key={key}
                className="rounded border border-border px-1.5 py-0.5 font-mono text-fg"
              >
                {key}
              </kbd>
            ))}
          </p>
        ) : undefined
      }
    />
  );
}
