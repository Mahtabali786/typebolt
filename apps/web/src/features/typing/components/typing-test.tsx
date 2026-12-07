"use client";

import { buildTest, LANGUAGES, type TestSetup } from "@typinglab/shared";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/api";
import { cx } from "@/lib/cx";
import { useTestPreferencesStore } from "@/stores/test-preferences-store";

import { useTypingPreferences } from "../hooks/use-typing-preferences";
import { useTypingSession } from "../hooks/use-typing-session";
import { bindTypingInput } from "../lib/input-controller";
import { isMainRowNumberCode } from "../lib/keyboard-layouts";
import { playKeySound } from "../lib/sound";
import { TypingSession } from "../lib/typing-session";
import { GridBoard } from "./grid-board";
import { QuickSettings } from "./quick-settings";
import { ResultView } from "./result-view";
import { TestToolbar } from "./test-toolbar";
import { TypingSurface } from "./typing-surface";

const newSeed = () => Math.floor(Math.random() * 0x7fffffff);

const WORD_SET_NAME = {
  common: "Random words",
  long: "Long words",
  alternating: "Alternating hands",
  numpad: "Numeric keypad",
} as const;
const CHALLENGE_NAME = {
  standard: "",
  "no-backspace": "No backspace",
  blind: "Blind",
  memory: "Memory",
  reverse: "Reverse",
} as const;

/** "English · Time 30 · Random words · Punctuation · Blind". */
export function describeSetup(setup: TestSetup): string {
  const parts: string[] = [];
  if (setup.mode !== "code" && setup.mode !== "custom" && setup.wordSet !== "numpad")
    parts.push(LANGUAGES[setup.language].name);
  switch (setup.mode) {
    case "time":
      parts.push(`Time ${String(setup.seconds)}`);
      break;
    case "words":
      parts.push(`${String(setup.wordCount)} words`);
      break;
    case "paragraph":
      parts.push(`Paragraph · ${setup.paragraphLength}`);
      break;
    case "code":
      parts.push(`Code · ${setup.codeLanguage}`);
      break;
    case "custom":
      parts.push("Custom text");
      break;
  }
  if (setup.mode === "time" || setup.mode === "words") {
    parts.push(WORD_SET_NAME[setup.wordSet]);
    if (setup.wordSet === "common" && setup.language === "en" && setup.difficulty !== "easy")
      parts.push(setup.difficulty);
    if (setup.punctuation) parts.push("punctuation");
    if (setup.numbers) parts.push("numbers");
    if (setup.capitalization) parts.push("capitals");
  }
  if (setup.challenge !== "standard") parts.push(CHALLENGE_NAME[setup.challenge]);
  if (setup.stopOnError) parts.push("stop on error");
  return parts.join(" · ");
}

/**
 * The typing test screen. Orchestration only: text comes from the shared generators,
 * all scoring from the engine (via TypingSession), presentation from child components.
 */
export function TypingTest() {
  const setup = useTestPreferencesStore((state) => state.setup);
  const setSetup = useTestPreferencesStore((state) => state.setSetup);
  const { preferences, update } = useTypingPreferences();
  const { isAuthenticated } = useAuth();

  const [seed, setSeed] = useState(newSeed);
  const [runId, setRunId] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [composition, setComposition] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [recallKey, setRecallKey] = useState<string | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  const effectiveSetup = useMemo(
    () => ({ ...setup, stopOnError: preferences.stopOnError }),
    [setup, preferences.stopOnError],
  );
  // runId rebuilds the same seeded text for "retry same text" (fresh generator state).
  const built = useMemo(() => buildTest(effectiveSetup, seed), [effectiveSetup, seed, runId]); // eslint-disable-line react-hooks/exhaustive-deps
  const key = `${JSON.stringify(built.setup)}:${String(seed)}:${String(runId)}`;
  const { session, snapshot } = useTypingSession(
    () => new TypingSession(built.engine, built.moreText ? { moreText: built.moreText } : {}),
    key,
  );
  const label = describeSetup(built.setup);
  const { display } = built;

  // --- Memory challenge: preview, then recall ------------------------------------------
  const previewActive = display.memory && recallKey !== key;
  const [previewLeft, setPreviewLeft] = useState(0);
  useEffect(() => {
    if (!previewActive) return;
    const endsAt = performance.now() + display.memoryPreviewMs;
    const tick = () => {
      const left = endsAt - performance.now();
      setPreviewLeft(Math.max(0, Math.ceil(left / 1000)));
      if (left <= 0) setRecallKey(key);
    };
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 200);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [previewActive, display.memoryPreviewMs, key]);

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

  const next = useCallback(() => {
    setSeed(newSeed());
    setComposition(null);
    input.current?.focus();
  }, []);
  const retry = useCallback(() => {
    setRunId((value) => value + 1);
    setComposition(null);
    input.current?.focus();
  }, []);

  // --- Input → engine ------------------------------------------------------------------
  const blockInput = previewActive || settingsOpen;
  useEffect(() => {
    const element = input.current;
    if (!element) return;
    return bindTypingInput(element, {
      onAction: (action) => {
        if (blockInput) return;
        const outcome = session.handle(action);
        if (action.type === "insert" && preferences.soundOnKeypress) {
          playKeySound(outcome.mistake, {
            style: preferences.soundStyle,
            volume: preferences.soundVolume,
            errorSound: preferences.errorSound,
          });
        }
        if (
          action.type !== "insert" &&
          !outcome.accepted &&
          !session.engine.config.allowBackspace
        ) {
          flash("Backspace is disabled in this challenge");
        }
      },
      onFlag: (flag) => {
        session.flag(flag);
        if (flag === "paste") flash("Pasting is not allowed in a test");
      },
      onComposition: setComposition,
    });
  }, [
    session,
    blockInput,
    flash,
    preferences.soundOnKeypress,
    preferences.soundStyle,
    preferences.soundVolume,
    preferences.errorSound,
  ]);

  // --- Keyboard shortcuts --------------------------------------------------------------
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (settingsOpen) return; // the dialog handles its own keys (Esc closes it)
      if (event.key === "Escape") {
        event.preventDefault();
        setSettingsOpen(true);
        return;
      }
      if (event.key === "Tab" && (preferences.quickRestart || snapshot.status === "finished")) {
        event.preventDefault();
        if (event.shiftKey) retry();
        else next();
        return;
      }
      if (
        display.layout === "numpad" &&
        event.target === input.current &&
        isMainRowNumberCode(event.code)
      ) {
        event.preventDefault();
        flash("Use the numeric keypad (with Num Lock on) for this test");
        return;
      }
      const target = event.target as HTMLElement | null;
      const elsewhere =
        target?.closest("input, textarea, select, button, [contenteditable]") &&
        target !== input.current;
      if (!elsewhere && event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey)
        input.current?.focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [settingsOpen, preferences.quickRestart, snapshot.status, display.layout, next, retry, flash]);

  // --- Hide the interface while typing -------------------------------------------------
  const running = snapshot.status === "running";
  useEffect(() => {
    const root = document.documentElement;
    if (running && preferences.hideUiWhileTyping) root.dataset.typing = "";
    else delete root.dataset.typing;
    return () => {
      delete root.dataset.typing;
    };
  }, [running, preferences.hideUiWhileTyping]);

  const result = session.result;
  if (result) {
    return (
      <ResultView
        result={result}
        label={label}
        layout={preferences.keyboardLayout}
        onNext={next}
        onRetry={retry}
      />
    );
  }

  // Next expected character, for the Grid Board guide.
  const word = snapshot.words[snapshot.cursor.word];
  const nextChar = word
    ? ((word.chars[snapshot.cursor.char]?.state === "extra"
        ? undefined
        : word.chars[snapshot.cursor.char]?.char) ??
      (snapshot.cursor.word === snapshot.words.length - 1 ? null : word.separator))
    : null;
  const committedWords = snapshot.words.filter((item) => item.committed).length;
  const timer =
    snapshot.remainingMs === null
      ? `${String(committedWords)}/${String(snapshot.words.length)}`
      : String(Math.ceil(snapshot.remainingMs / 1000));
  // The board models Latin layouts only; it would give no guidance for Urdu text, and in
  // the memory challenge it would reveal the hidden letters.
  const boardMode = display.memory || display.direction === "rtl" ? "OFF" : preferences.boardMode;

  return (
    <div className="flex flex-col gap-8">
      <div className="transition-opacity duration-300 typing:pointer-events-none typing:opacity-0">
        <TestToolbar setup={built.setup} onChange={setSetup} />
      </div>

      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <div className="flex items-baseline gap-6 tabular-nums">
          <span
            className="text-3xl font-semibold text-accent"
            aria-label={snapshot.remainingMs === null ? "Words completed" : "Seconds left"}
          >
            {timer}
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
              {running && !display.blind ? `${snapshot.live.accuracy.toFixed(1)}%` : "–"}
            </span>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden text-xs text-fg-muted sm:inline">{label}</span>
          <Button
            variant="ghost"
            className="h-8 px-2.5 text-xs"
            onClick={next}
            aria-label="Restart with new text"
          >
            ↻ Restart
          </Button>
          <Button
            variant="ghost"
            className="h-8 px-2.5 text-xs"
            onClick={() => {
              setSettingsOpen(true);
            }}
            aria-label="Test settings"
          >
            ⚙ Settings
          </Button>
        </div>
      </div>

      <div
        className="relative cursor-text"
        onClick={() => {
          input.current?.focus();
        }}
      >
        <textarea
          ref={input}
          aria-label="Type the text shown"
          aria-describedby="test-rules"
          autoFocus
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          inputMode={display.layout === "numpad" ? "decimal" : "text"}
          enterKeyHint="next"
          className="absolute inset-0 h-full w-full resize-none opacity-0"
          onFocus={() => {
            setFocused(true);
          }}
          onBlur={() => {
            setFocused(false);
          }}
        />
        <div className={cx("transition", !focused && !previewActive && "blur-[3px]")}>
          <TypingSurface
            snapshot={snapshot}
            display={display}
            hideUntyped={display.memory && !previewActive}
            caretStyle={preferences.caretStyle}
            textSize={preferences.textSize}
            composition={composition}
          />
        </div>
        {previewActive ? (
          <div className="pointer-events-none absolute inset-x-0 -bottom-12 flex items-center justify-center gap-3 text-sm text-fg-muted">
            Memorise the text · hidden in{" "}
            <span className="font-semibold text-fg tabular-nums">{previewLeft}s</span>
            <Button
              variant="secondary"
              className="pointer-events-auto h-8 text-xs"
              onClick={() => {
                setRecallKey(key);
                input.current?.focus();
              }}
            >
              Start now
            </Button>
          </div>
        ) : (
          !focused && (
            <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-fg-muted">
              Click here or start typing to focus
            </p>
          )
        )}
      </div>

      <p id="test-rules" className="sr-only">
        {label}
      </p>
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
          mode={boardMode}
          layout={preferences.keyboardLayout}
          nextChar={snapshot.status === "finished" ? null : (nextChar ?? null)}
          keyStats={boardMode === "HEAT" ? sessionKeyStats(session) : undefined}
          showNumberRow={
            built.setup.numbers || built.setup.mode === "code" || built.setup.mode === "custom"
          }
          numpad={display.layout === "numpad"}
        />
      </div>

      <p className="hidden text-center text-xs text-fg-muted transition-opacity md:block typing:opacity-0">
        <kbd className="rounded border border-border px-1 font-mono">tab</kbd> new test ·{" "}
        <kbd className="rounded border border-border px-1 font-mono">shift</kbd>+
        <kbd className="rounded border border-border px-1 font-mono">tab</kbd> retry ·{" "}
        <kbd className="rounded border border-border px-1 font-mono">esc</kbd> settings
      </p>

      <QuickSettings
        open={settingsOpen}
        onClose={() => {
          setSettingsOpen(false);
          input.current?.focus();
        }}
        preferences={preferences}
        update={update}
        signedIn={isAuthenticated}
      />
    </div>
  );
}

/** Live per-key statistics for the heat board while typing (empty before the first key). */
function sessionKeyStats(session: TypingSession) {
  return session.engine.status === "idle" ? {} : session.liveKeyStats();
}
