"use client";

import { buildTest, DEFAULT_TEST_SETUP, describeSetup, type TestSetup } from "@typinglab/shared";
import dynamic from "next/dynamic";
import { gsap } from "gsap";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/api";
import { cx } from "@/lib/cx";
import { useTestPreferencesStore } from "@/stores/test-preferences-store";

import { useResultSaving } from "../hooks/use-result-saving";
import { useTypingPreferences } from "../hooks/use-typing-preferences";
import { useTypingInput } from "../hooks/use-typing-input";
import { useTypingSession } from "../hooks/use-typing-session";
import { isMainRowNumberCode } from "../lib/keyboard-layouts";
import { useMotion } from "../lib/motion";
import { TypingSession } from "../lib/typing-session";
import { GridBoard } from "./grid-board";
import { LiveStats, ProgressLine } from "./live-stats";
import type { SettingsTab } from "./quick-settings";
import { TestToolbar } from "./test-toolbar";
import { TypingStage } from "./typing-stage";
import { TypingSurface } from "./typing-surface";

// Split from the test's own code so the test is ready sooner: the result screen is only
// needed when a test ends (it is preloaded once the test is up), the settings on demand.
const loadResultView = () => import("./result-view").then((module) => module.ResultView);
const ResultView = dynamic(loadResultView);
const QuickSettings = dynamic(() =>
  import("./quick-settings").then((module) => module.QuickSettings),
);

const newSeed = () => Math.floor(Math.random() * 0x7fffffff);

/**
 * The typing test screen. Orchestration only: text comes from the shared generators,
 * all scoring from the engine (via TypingSession), presentation from child components.
 */
export function TypingTest({ preset }: { preset?: Partial<TestSetup> }) {
  const setup = useTestPreferencesStore((state) => state.setup);
  const setSetup = useTestPreferencesStore((state) => state.setSetup);

  // A landing page opens with its own test (before the first paint, so the remembered
  // setup never flashes). The visitor can still change everything from the toolbar.
  useLayoutEffect(() => {
    if (preset) setSetup({ ...DEFAULT_TEST_SETUP, ...preset });
  }, [preset, setSetup]);

  useEffect(() => {
    void loadResultView();
  }, []);
  const { preferences, update } = useTypingPreferences();
  const motion = useMotion(preferences.display.motion);
  const { isAuthenticated } = useAuth();

  const [seed, setSeed] = useState(newSeed);
  const [runId, setRunId] = useState(0);
  const [settingsTab, setSettingsTab] = useState<SettingsTab | null>(null);
  const settingsOpen = settingsTab !== null;
  const layout = useRef<HTMLDivElement>(null);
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
  const { state: savingState, onFirstInput } = useResultSaving(
    session,
    built.setup,
    seed,
    isAuthenticated,
  );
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
  useTypingInput(input, session, {
    blocked: previewActive || settingsOpen,
    preferences,
    onFirstInput,
    onComposition: setComposition,
    flash,
  });

  // --- Keyboard shortcuts --------------------------------------------------------------
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (settingsOpen) return; // the dialog handles its own keys (Esc closes it)
      if (event.key === "Escape") {
        event.preventDefault();
        setSettingsTab("font");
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

  // Each new test glides in: stats, text and keyboard, one after another.
  useLayoutEffect(() => {
    const items = layout.current?.querySelectorAll("[data-enter]");
    if (!motion || !items?.length) return;
    const { y, ...timing } = motion.enter;
    const tween = gsap.fromTo(
      items,
      { y, opacity: 0 },
      { y: 0, opacity: 1, ...timing, clearProps: "transform,opacity" },
    );
    return () => {
      tween.kill();
      gsap.set(items, { clearProps: "transform,opacity" });
    };
  }, [key, motion, session.result]);

  const look = preferences.display;
  const result = session.result;
  if (result) {
    return (
      <TypingStage display={look} motion={motion}>
        <ResultView
          result={result}
          label={label}
          layout={preferences.keyboardLayout}
          onNext={next}
          onRetry={retry}
          saving={savingState}
          motion={motion}
        />
      </TypingStage>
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
  // The board models Latin layouts only; it would give no guidance for Urdu text, and in
  // the memory challenge it would reveal the hidden letters.
  const boardMode = display.memory || display.direction === "rtl" ? "OFF" : preferences.boardMode;
  const openSettings = (tab: SettingsTab) => () => {
    setSettingsTab(tab);
  };

  return (
    <TypingStage display={look} motion={motion}>
      <div ref={layout} className="flex flex-col gap-5">
        <div className="flex items-start gap-2 transition-opacity duration-300 typing:pointer-events-none typing:opacity-0">
          <div className="min-w-0 flex-1">
            <TestToolbar setup={built.setup} onChange={setSetup} />
          </div>
          <div className="flex shrink-0 gap-1.5">
            <IconButton label="Themes" onClick={openSettings("theme")}>
              <path d="M12 3a9 9 0 0 0 0 18c.9 0 1.5-.7 1.5-1.5 0-.4-.2-.8-.4-1.1-.3-.3-.4-.6-.4-1 0-.8.7-1.5 1.5-1.5H16a5 5 0 0 0 5-5c0-4.4-4-7.9-9-7.9Zm-5.5 9a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm3-4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm5 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm3 4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Z" />
            </IconButton>
            <IconButton label="Test settings" onClick={openSettings("font")}>
              <path d="M19.4 13a7.6 7.6 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.4 7.4 0 0 0-1.7-1L15 3h-4l-.4 2.7a7.4 7.4 0 0 0-1.7 1l-2.5-1-2 3.5L6.6 11a7.6 7.6 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1c.5.4 1.1.7 1.7 1L11 21h4l.4-2.7c.6-.3 1.2-.6 1.7-1l2.5 1 2-3.5L19.4 13ZM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Z" />
            </IconButton>
          </div>
        </div>

        <div data-enter className="flex flex-col gap-3">
          <LiveStats
            display={look}
            timer={
              snapshot.remainingMs === null
                ? { kind: "words", done: committedWords, total: snapshot.words.length }
                : { kind: "seconds", value: Math.ceil(snapshot.remainingMs / 1000) }
            }
            wpm={running ? snapshot.live.wpm : null}
            accuracy={running && !display.blind ? snapshot.live.accuracy : null}
            streak={display.blind ? 0 : session.streak}
            motion={motion}
          />
          {look.showProgress && <ProgressLine progress={snapshot.progress} motion={motion} />}
        </div>

        <div
          data-enter
          className={cx(
            "relative mx-auto w-full cursor-text rounded-3xl bg-surface px-5 py-5 shadow-sm ring-1 ring-border/50 sm:px-8 sm:py-6",
            TEXT_WIDTH_CLASS[look.textWidth],
          )}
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
          <div
            className={cx("transition duration-300", !focused && !previewActive && "blur-[3px]")}
          >
            <TypingSurface
              snapshot={snapshot}
              display={display}
              hideUntyped={display.memory && !previewActive}
              caretStyle={preferences.caretStyle}
              smoothCaret={preferences.smoothCaret}
              look={look}
              motion={motion}
              composition={composition}
            />
          </div>
          {previewActive ? (
            <div className="pointer-events-none absolute inset-x-0 -bottom-12 flex items-center justify-center gap-3 text-sm text-fg-muted">
              Memorise the text · hidden in{" "}
              <span className="font-semibold text-fg tabular-nums">{previewLeft}s</span>
              <Button
                variant="secondary"
                className="pointer-events-auto h-8 rounded-full text-xs"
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
              <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm font-medium text-fg-muted">
                Click here or start typing to focus
              </p>
            )
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 transition-opacity duration-300 typing:opacity-0">
          <PillButton onClick={next} icon="↻" hint="Restart with new text (Tab)">
            New test
          </PillButton>
          <PillButton onClick={retry} icon="⟲" hint="Retry the same text (Shift+Tab)">
            Retry
          </PillButton>
          <span className="hidden text-xs text-fg-muted sm:inline">{label}</span>
        </div>

        <p id="test-rules" className="sr-only">
          {label}
        </p>
        <p
          role="status"
          className={cx(
            "-my-3 h-5 text-center text-sm text-warning transition-opacity",
            notice ? "opacity-100" : "opacity-0",
          )}
        >
          {notice}
        </p>

        <div data-enter className="hidden justify-center md:flex">
          <GridBoard
            mode={boardMode}
            layout={preferences.keyboardLayout}
            nextChar={snapshot.status === "finished" ? null : (nextChar ?? null)}
            keyStats={boardMode === "HEAT" ? sessionKeyStats(session) : undefined}
            showNumberRow={
              built.setup.numbers || built.setup.mode === "code" || built.setup.mode === "custom"
            }
            numpad={display.layout === "numpad"}
            fingerColors={look.fingerColors}
            motion={motion?.key ?? null}
          />
        </div>

        <p className="hidden text-center text-xs text-fg-muted transition-opacity md:block typing:opacity-0">
          <kbd className="rounded border border-border px-1 font-mono">tab</kbd> new test ·{" "}
          <kbd className="rounded border border-border px-1 font-mono">shift</kbd>+
          <kbd className="rounded border border-border px-1 font-mono">tab</kbd> retry ·{" "}
          <kbd className="rounded border border-border px-1 font-mono">esc</kbd> settings
        </p>
      </div>

      <QuickSettings
        tab={settingsTab}
        onTabChange={setSettingsTab}
        onClose={() => {
          setSettingsTab(null);
          input.current?.focus();
        }}
        preferences={preferences}
        update={update}
        signedIn={isAuthenticated}
      />
    </TypingStage>
  );
}

const TEXT_WIDTH_CLASS = { narrow: "max-w-2xl", normal: "max-w-4xl", wide: "max-w-none" } as const;

function IconButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="flex size-9 items-center justify-center rounded-full bg-surface text-fg-muted shadow-sm ring-1 ring-border/60 transition-[color,transform] duration-300 ease-[cubic-bezier(.34,1.56,.64,1)] hover:scale-110 hover:text-accent motion-reduce:transition-none"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[18px] fill-current">
        {children}
      </svg>
    </button>
  );
}

/** The visible words are the button's name (voice control users say what they see). */
function PillButton({
  icon,
  hint,
  onClick,
  children,
}: {
  icon: string;
  hint: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={hint}
      onClick={onClick}
      className="rounded-full bg-surface px-4 py-2 text-xs font-medium text-fg-muted shadow-sm ring-1 ring-border/60 transition-[color,transform] duration-300 ease-[cubic-bezier(.34,1.56,.64,1)] hover:scale-105 hover:text-fg active:scale-95 motion-reduce:transition-none"
    >
      <span aria-hidden="true">{icon} </span>
      {children}
    </button>
  );
}

/** Live per-key statistics for the heat board while typing (empty before the first key). */
function sessionKeyStats(session: TypingSession) {
  return session.engine.status === "idle" ? {} : session.liveKeyStats();
}
