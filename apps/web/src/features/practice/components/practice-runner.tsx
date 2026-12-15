"use client";

import { drillPassed, type PracticeOutcome, type PracticeSession } from "@typinglab/shared";
import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { IssuedTestRunner } from "@/features/typing/components/issued-test-runner";
import { PracticeVerdict } from "@/features/typing/components/result-status";
import type { TypingSession } from "@/features/typing/lib/typing-session";

import { recordGuestVerdict } from "../lib/guest-practice";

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
  nextLabel,
  guest = false,
}: {
  session: PracticeSession;
  onNext: () => void;
  onExit: () => void;
  starting: boolean;
  /** What the result's main button says (default: "Next drill"). */
  nextLabel?: string;
  /** A visitor's drill, made in the browser: not saved; the verdict is worked out here. */
  guest?: boolean;
}) {
  const next = useCallback(() => {
    if (!starting) onNext();
  }, [starting, onNext]);
  const { targets } = drill.drill;

  // A visitor's verdict, from the finished result against the drill's targets (signed-in
  // drills get theirs from the server, under the result).
  const [session, setSession] = useState<TypingSession | null>(null);
  const [verdict, setVerdict] = useState<PracticeOutcome | null>(null);
  useEffect(() => {
    if (!guest || !session) return;
    const check = () => {
      const result = session.result;
      if (!result) return;
      unsubscribe();
      const passed = drillPassed(drill.drill.targets, result);
      recordGuestVerdict(drill.drill.mode, drill.drill.level, passed);
      setVerdict({ mode: drill.drill.mode, level: drill.drill.level, targets, passed });
    };
    const unsubscribe = session.subscribe(check);
    return unsubscribe;
  }, [guest, session, drill, targets]);

  return (
    <IssuedTestRunner
      test={drill}
      saved={!guest}
      onSession={guest ? setSession : undefined}
      label={drill.drill.title}
      onNext={next}
      nextLabel={nextLabel ?? (starting ? "Preparing…" : "Next drill")}
      inputLabel="Type the drill text shown"
      header={
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium tracking-wide text-accent uppercase">
              Practice · level {drill.drill.level}
            </p>
            <h2 className="text-xl font-semibold">{drill.drill.title}</h2>
            <p className="mt-0.5 text-sm text-fg-muted">{drill.drill.description}</p>
            {guest && (
              <div className="mt-3 flex flex-col gap-1.5">
                {verdict && <PracticeVerdict outcome={verdict} />}
                <p className="text-xs text-fg-muted">
                  Practising as a guest: your level is kept on this device, and nothing is saved to
                  an account.
                </p>
              </div>
            )}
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
