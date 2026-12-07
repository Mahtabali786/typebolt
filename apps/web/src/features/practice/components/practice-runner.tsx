"use client";

import { buildTest, type PracticeSession } from "@typinglab/shared";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { GridBoard } from "@/features/typing/components/grid-board";
import { ResultView } from "@/features/typing/components/result-view";
import { TypingSurface } from "@/features/typing/components/typing-surface";
import { useResultSaving } from "@/features/typing/hooks/use-result-saving";
import { useTypingInput } from "@/features/typing/hooks/use-typing-input";
import { useTypingPreferences } from "@/features/typing/hooks/use-typing-preferences";
import { useTypingSession } from "@/features/typing/hooks/use-typing-session";
import { TypingSession } from "@/features/typing/lib/typing-session";
import { cx } from "@/lib/cx";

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
  const { preferences } = useTypingPreferences();
  const input = useRef<HTMLTextAreaElement>(null);
  const [composition, setComposition] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const built = useMemo(() => buildTest(drill.setup, drill.seed), [drill]);
  const { session, snapshot } = useTypingSession(
    () => new TypingSession(built.engine),
    drill.attemptId,
  );
  const issued = useMemo(
    () => ({
      attemptId: drill.attemptId,
      seed: drill.seed,
      setup: drill.setup,
      expiresAt: drill.expiresAt,
    }),
    [drill],
  );
  const { state: saving, onFirstInput } = useResultSaving(
    session,
    drill.setup,
    drill.seed,
    true,
    issued,
  );

  const flash = useCallback((message: string) => {
    setNotice(message);
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => {
      setNotice(null);
    }, 2500);
    return () => {
      clearTimeout(timer);
    };
  }, [notice]);

  useTypingInput(input, session, {
    blocked: false,
    preferences,
    onFirstInput,
    onComposition: setComposition,
    flash,
  });

  // Tab starts the next drill once this one is finished.
  const finished = snapshot.status === "finished";
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Tab" && finished && !starting) {
        event.preventDefault();
        onNext();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [finished, starting, onNext]);

  const { targets } = drill.drill;
  const header = (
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
  );

  const result = session.result;
  if (result) {
    return (
      <div className="flex flex-col gap-8">
        {header}
        <ResultView
          result={result}
          label={drill.drill.title}
          layout={preferences.keyboardLayout}
          onNext={onNext}
          nextLabel={starting ? "Preparing…" : "Next drill"}
          saving={saving}
        />
      </div>
    );
  }

  const word = snapshot.words[snapshot.cursor.word];
  const nextChar = word
    ? (word.chars[snapshot.cursor.char]?.char ??
      (snapshot.cursor.word === snapshot.words.length - 1 ? null : word.separator))
    : null;
  const committed = snapshot.words.filter((item) => item.committed).length;
  const running = snapshot.status === "running";

  return (
    <div className="flex flex-col gap-8">
      {header}
      {drill.drill.focusKeys.length > 0 && (
        <p className="flex flex-wrap items-center gap-2 text-xs text-fg-muted">
          Focus:
          {drill.drill.focusKeys.map((key) => (
            <kbd key={key} className="rounded border border-border px-1.5 py-0.5 font-mono text-fg">
              {key}
            </kbd>
          ))}
        </p>
      )}

      <div className="flex items-baseline gap-6 tabular-nums">
        <span className="text-3xl font-semibold text-accent" aria-label="Words completed">
          {committed}/{snapshot.words.length}
        </span>
        <span className="text-sm text-fg-muted">
          wpm{" "}
          <span className="font-semibold text-fg">
            {running ? Math.round(snapshot.live.wpm) : "–"}
          </span>
        </span>
        <span className="text-sm text-fg-muted">
          accuracy{" "}
          <span className="font-semibold text-fg">
            {running ? `${snapshot.live.accuracy.toFixed(1)}%` : "–"}
          </span>
        </span>
      </div>

      <div
        className="relative cursor-text"
        onClick={() => {
          input.current?.focus();
        }}
      >
        <textarea
          ref={input}
          aria-label="Type the drill text shown"
          autoFocus
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          className="absolute inset-0 h-full w-full resize-none opacity-0"
          onFocus={() => {
            setFocused(true);
          }}
          onBlur={() => {
            setFocused(false);
          }}
        />
        <div className={cx("transition", !focused && "blur-[3px]")}>
          <TypingSurface
            snapshot={snapshot}
            display={built.display}
            hideUntyped={false}
            caretStyle={preferences.caretStyle}
            textSize={preferences.textSize}
            composition={composition}
          />
        </div>
        {!focused && (
          <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-fg-muted">
            Click here or start typing to focus
          </p>
        )}
      </div>

      <p
        role="status"
        className={cx(
          "h-5 text-center text-sm text-warning transition-opacity",
          notice ? "opacity-100" : "opacity-0",
        )}
      >
        {notice}
      </p>

      <div className="hidden justify-center md:flex">
        <GridBoard
          mode={preferences.boardMode}
          layout={preferences.keyboardLayout}
          nextChar={finished ? null : nextChar}
          keyStats={
            preferences.boardMode === "HEAT" && session.engine.status !== "idle"
              ? session.liveKeyStats()
              : undefined
          }
          showNumberRow
          numpad={false}
        />
      </div>
    </div>
  );
}
