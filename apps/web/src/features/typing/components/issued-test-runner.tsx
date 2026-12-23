"use client";

import { buildTest, type IssuedTest, type TypingResult } from "@typinglab/shared";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { cx } from "@/lib/cx";

import { useResultSaving, type SavingState } from "../hooks/use-result-saving";
import { useSwallowAfterFinish } from "../hooks/use-swallow-after-finish";
import { useTypingInput } from "../hooks/use-typing-input";
import { CapsLockNotice } from "./caps-lock-notice";
import { BackgroundEffect } from "./background-effect";
import { useTypingPreferences } from "../hooks/use-typing-preferences";
import { TYPING_FONT_VARIABLES } from "../lib/fonts";
import { useMotion } from "../lib/motion";
import { useTypingSession } from "../hooks/use-typing-session";
import { TypingSession } from "../lib/typing-session";
import { GridBoard, keyPressOf } from "./grid-board";
import { ResultView } from "./result-view";
import { TypingSurface, type GhostCursor } from "./typing-surface";

export interface IssuedTestRunnerProps {
  /** A test the server issued (drill, lesson exercise or exam sitting). */
  test: IssuedTest;
  header: ReactNode;
  /** Shown between the header and the text, e.g. focus keys or exam rules. */
  banner?: ReactNode;
  /** Tighter spacing above the text (races): the text sits higher, at eye level. */
  dense?: boolean;
  /** Small controls at the right end of the stats row (the race view's own). */
  statsExtra?: ReactNode;
  /** Live wpm and accuracy while typing; exams may hide them. */
  showLiveStats?: boolean;
  /** Label for the result view. */
  label: string;
  onNext: () => void;
  nextLabel: string;
  /** Replaces the default result view (exams show their own report). */
  renderResult?: (saving: SavingState, result: TypingResult) => ReactNode;
  /** Screen-reader label for the hidden input. */
  inputLabel?: string;
  /** Ignore typing for now (a race countdown); the text is already visible. */
  blocked?: boolean;
  /** Receives the typing session once it exists, e.g. to stream race keystrokes. */
  onSession?: ((session: TypingSession) => void) | undefined;
  /** Other racers' positions in the text, drawn as faint cursors (races). */
  ghosts?: readonly GhostCursor[] | undefined;
  /** No running clock (races): words completed show instead, even for a timed text. */
  hideClock?: boolean;
  /**
   * Submitted and saved (default). False for a test the browser made itself (a visitor's
   * practice drill): it plays the same, and the result says it wasn't saved.
   */
  saved?: boolean;
  /**
   * Draws the keyboard under the text in place of the player's Grid Board (the academy's
   * keyboard and hands). Receives the next character; null once finished.
   */
  keyboard?: ((nextChar: string | null) => ReactNode) | undefined;
}

const formatClock = (ms: number) => {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(seconds / 60))}:${String(seconds % 60).padStart(2, "0")}`;
};

/**
 * Plays one server-issued test on the shared engine. It is submitted, re-scored and
 * integrity-checked like any test; the response carries the drill, lesson or exam verdict.
 * Tab moves on once the test is finished.
 */
export function IssuedTestRunner({
  test,
  header,
  banner,
  dense = false,
  statsExtra,
  showLiveStats = true,
  label,
  onNext,
  nextLabel,
  renderResult,
  inputLabel = "Type the text shown",
  blocked = false,
  onSession,
  ghosts,
  hideClock = false,
  saved = true,
  keyboard,
}: IssuedTestRunnerProps) {
  const { preferences } = useTypingPreferences();
  // Races, exams and challenges keep their page's colours but use the player's text,
  // caret and motion settings.
  const motion = useMotion(preferences.display);
  const input = useRef<HTMLTextAreaElement>(null);
  const [composition, setComposition] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const built = useMemo(() => buildTest(test.setup, test.seed), [test]);
  const { session, snapshot } = useTypingSession(
    // Timed tests keep generating text ahead of the typist (the server checks it matches).
    () => new TypingSession(built.engine, built.moreText ? { moreText: built.moreText } : {}),
    test.attemptId,
  );
  const { state: saving, onFirstInput } = useResultSaving(
    session,
    test.setup,
    test.seed,
    saved,
    saved ? test : undefined,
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

  useEffect(() => {
    onSession?.(session);
  }, [session, onSession]);

  useTypingInput(input, session, {
    blocked,
    preferences,
    onFirstInput,
    onComposition: setComposition,
    flash,
  });

  const finished = snapshot.status === "finished";
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Tab" && finished) {
        event.preventDefault();
        onNext();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [finished, onNext]);

  const result = session.result;
  // A stray space after the last word must not scroll the result away.
  useSwallowAfterFinish(result !== null);
  if (result) {
    return (
      <div className="flex flex-col gap-8">
        {header}
        {renderResult ? (
          renderResult(saving, result)
        ) : (
          <ResultView
            result={result}
            label={label}
            layout={preferences.keyboardLayout}
            onNext={onNext}
            nextLabel={nextLabel}
            saving={saving}
            particles={preferences.display.particleEffects}
          />
        )}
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
  const timed = built.engine.mode === "time";
  const numpad = built.display.layout === "numpad";

  return (
    <div className={dense ? "flex flex-col gap-4" : "flex flex-col gap-8"}>
      {header}
      {banner}

      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2 tabular-nums">
        {timed && !hideClock ? (
          <span className="text-3xl font-semibold text-accent" aria-label="Time remaining">
            {formatClock(snapshot.remainingMs ?? 0)}
          </span>
        ) : (
          <span className="text-3xl font-semibold text-accent" aria-label="Words completed">
            {committed}/{snapshot.words.length}
          </span>
        )}
        {showLiveStats ? (
          <>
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
          </>
        ) : hideClock ? null : (
          <span className="text-sm text-fg-muted">
            {Math.round(snapshot.progress * 100)}% of the time used
          </span>
        )}
        {statsExtra && <div className="ms-auto self-center">{statsExtra}</div>}
      </div>

      <div
        // The font variables live on the typing test's stage; races and exams have no stage,
        // so without them every downloadable font fell back to the page's sans-serif.
        className={cx("relative isolate cursor-text rounded-2xl", TYPING_FONT_VARIABLES)}
        onClick={() => {
          input.current?.focus();
        }}
      >
        <BackgroundEffect
          effect={preferences.display.backgroundEffect}
          motion={preferences.display.motion}
          still={motion === null}
          particles={preferences.display.particleEffects}
        />
        <CapsLockNotice />
        <textarea
          data-typing-input
          ref={input}
          aria-label={inputLabel}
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
            smoothCaret={preferences.smoothCaret}
            look={preferences.display}
            motion={motion}
            composition={composition}
            ghosts={ghosts}
            effects={ghosts !== undefined}
          />
        </div>
        {!focused && (
          <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-fg-muted">
            {blocked ? "Click here to get ready" : "Click here or start typing to focus"}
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

      {keyboard ? (
        keyboard(finished ? null : nextChar)
      ) : preferences.display.showKeyboard ? (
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
            numpad={numpad}
            fingerColors={preferences.display.fingerColors}
            motion={motion?.key ?? null}
            keyPress={keyPressOf(preferences.display, motion !== null)}
          />
        </div>
      ) : null}
    </div>
  );
}
