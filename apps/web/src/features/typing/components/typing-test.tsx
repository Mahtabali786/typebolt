"use client";

import {
  buildTest,
  configKeyFor,
  describeSetup,
  normalizeSetup,
  type TestSetup,
  type TypingDisplay,
  type TypingResult,
} from "@typinglab/shared";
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
import { createPortal } from "react-dom";

import { Button } from "@/components/ui/button";
import { useFrameWatch } from "@/features/appearance/lib/frame-watch";
import { useAuth } from "@/features/auth/api";
import { HEADER_TOOLBAR_ID } from "@/components/header-toolbar";
import { cx } from "@/lib/cx";
import { track } from "@/lib/track";
import { useAppearanceStore } from "@/stores/appearance-store";
import { useTestPreferencesStore } from "@/stores/test-preferences-store";

import { useFullscreen } from "../hooks/use-fullscreen";
import { useLessons } from "../hooks/use-lessons";
import { usePaceBest } from "../hooks/use-pace-best";
import { useResultSaving } from "../hooks/use-result-saving";
import { useSwallowAfterFinish } from "../hooks/use-swallow-after-finish";
import { useTypingPreferences } from "../hooks/use-typing-preferences";
import { useTypingInput } from "../hooks/use-typing-input";
import {
  useDeferredLiveSnapshot,
  useSession,
  useDeferredText,
  useSessionStatus,
} from "../hooks/use-typing-session";
import { isMainRowNumberCode } from "../lib/keyboard-layouts";
import { lessonOf } from "../lib/lessons";
import { loadSoundEngine } from "../lib/sound";
import { useMotion, type MotionPreset } from "../lib/motion";
import { keepGuestTest } from "../lib/guest-history";
import { forgetPreview, previewSeed, previewSetup } from "../lib/preview";
import { TypingSession } from "../lib/typing-session";
import { CapsLockNotice } from "./caps-lock-notice";
import { GridBoard, keyPressOf, type GridBoardProps } from "./grid-board";
import { LiveStats, ProgressLine } from "./live-stats";
import { LazySettings } from "./lazy-settings";
import type { SettingsTab } from "./quick-settings";
import {
  EXIT_FULLSCREEN,
  FULLSCREEN,
  GEAR,
  IconButton,
  PillButton,
  ShortcutHints,
} from "./test-chrome";
import { TestToolbar } from "./test-toolbar";
import { TypingStage } from "./typing-stage";
import { TypingSurface, type FastText, type TypingSurfaceProps } from "./typing-surface";

// Split from the test's own code so the test is ready sooner: the result screen is only
// needed when a test ends (it is preloaded once the test is up), the settings on demand.
const loadResultView = () => import("./result-view").then((module) => module.ResultView);
const ResultView = dynamic(loadResultView);

const newSeed = () => Math.floor(Math.random() * 0x7fffffff);

/**
 * The typing test screen. Orchestration only: text comes from the shared generators,
 * all scoring from the engine (via TypingSession), presentation from child components.
 *
 * `page`: the test is the whole page (/typing-test). The page then takes the test's theme,
 * the test sits on the page's background rather than in a panel, and it can go fullscreen.
 */
export function TypingTest({
  preset,
  page = false,
}: {
  preset?: Partial<TestSetup>;
  page?: boolean;
}) {
  const remembered = useTestPreferencesStore((state) => state.setup);
  const remember = useTestPreferencesStore((state) => state.setSetup);

  // A landing page opens with its own test. The visitor can still change everything from the
  // toolbar, for this page only: the home page's remembered test stays as they left it.
  const [pageSetup, setPageSetup] = useState(() => (preset ? previewSetup(preset) : null));
  const setup = pageSetup ?? remembered;
  const setSetup = useCallback(
    (patch: Partial<TestSetup>) => {
      if (preset) {
        setPageSetup((current) =>
          normalizeSetup({ ...previewSetup(preset), ...current, ...patch }),
        );
      } else remember(patch);
    },
    [preset, remember],
  );

  useEffect(() => {
    void loadResultView();
  }, []);
  const { preferences, update } = useTypingPreferences();
  const motion = useMotion(preferences.display);
  const { full, toggle: toggleFullscreen } = useFullscreen();

  useEffect(() => {
    if (!page) return;
    const store = useAppearanceStore.getState();
    store.setTestPage(true);
    return () => {
      store.setTestPage(false);
    };
  }, [page]);
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  // The words already on the page while the test was loading, if any, are the ones to type.
  const [seed, setSeed] = useState(() => previewSeed() ?? newSeed());
  useEffect(forgetPreview, []);
  const [runId, setRunId] = useState(0);
  const [settingsTab, setSettingsTab] = useState<SettingsTab | null>(null);
  const settingsOpen = settingsTab !== null;
  const layout = useRef<HTMLDivElement>(null);
  const [composition, setComposition] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [recallKey, setRecallKey] = useState<string | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  // Ready to type as soon as the box appears. On arrival the page must stay at its top: a tab
  // that isn't on screen yet has no height, so plain focus (autoFocus) would scroll it down to
  // the box and leave the visitor in the article. Later boxes (after a result) may scroll.
  const arrived = useRef(false);
  const attachInput = useCallback((element: HTMLTextAreaElement | null) => {
    input.current = element;
    if (!element) return;
    element.focus({ preventScroll: !arrived.current });
    arrived.current = true;
  }, []);

  const effectiveSetup = useMemo(
    () => ({ ...setup, stopOnError: preferences.stopOnError }),
    [setup, preferences.stopOnError],
  );
  // runId rebuilds the same seeded text for "retry same text" (fresh generator state).
  const built = useMemo(() => buildTest(effectiveSetup, seed), [effectiveSetup, seed, runId]); // eslint-disable-line react-hooks/exhaustive-deps
  const key = `${JSON.stringify(built.setup)}:${String(seed)}:${String(runId)}`;
  // The page renders per keystroke, not per clock tick: TestStats follows the clock.
  // The page itself re-renders only when the test's status changes. The text and keyboard
  // follow keystrokes (TestText, TestKeyboard), the stats the clock (TestStats).
  const { session } = useSession(
    () => new TypingSession(built.engine, built.moreText ? { moreText: built.moreText } : {}),
    key,
  );
  const status = useSessionStatus(session);
  useLessons();
  // A typing lesson is played as a custom text: its results carry the lesson's name.
  const lesson = built.setup.mode === "custom" ? lessonOf(built.setup.customText) : undefined;
  const label = lesson
    ? `Lesson ${lesson.title}${built.setup.lowercase ? " · lowercase" : ""}`
    : describeSetup(built.setup);
  const { state: savingState, onFirstInput: issueTest } = useResultSaving(
    session,
    built.setup,
    seed,
    isAuthenticated,
  );
  const tracked = useMemo(
    () => ({
      mode: lesson ? "lesson" : built.setup.mode,
      ...(built.setup.mode === "time" && { seconds: built.setup.seconds }),
      language: lesson?.language ?? built.setup.language,
    }),
    [built.setup, lesson],
  );
  const onFirstInput = useCallback(() => {
    issueTest();
    track("typing_test_started", tracked);
  }, [issueTest, tracked]);
  // Once per result, however often the page renders it.
  const trackedResult = useRef<TypingResult | null>(null);
  useEffect(() => {
    if (!session.result || trackedResult.current === session.result) return;
    trackedResult.current = session.result;
    track("typing_test_completed", tracked);
  }, [session.result, tracked]);
  // A lesson's text is in its language (fonts, screen readers), unlike your own text.
  const lessonLanguage = lesson?.language;
  const display = useMemo(
    () =>
      lessonLanguage && built.display.lang === null
        ? { ...built.display, lang: lessonLanguage }
        : built.display,
    [built.display, lessonLanguage],
  );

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

  const closeSettings = useCallback(() => {
    setSettingsTab(null);
    input.current?.focus();
  }, []);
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

  // --- Links home -----------------------------------------------------------------------
  // The test and its result share one page (/), so a link home (the "Typing test" tab, the
  // logo) would go nowhere while a result or a test is showing: it starts a new test instead.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest("a[href]");
      if (!(link instanceof HTMLAnchorElement)) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname !== window.location.pathname)
        return;
      if (url.search || url.hash) return;
      // Heard before the link's own handler (capture), which would see the same page and
      // stay put; the link still runs, as a no-op.
      next();
      window.scrollTo({ top: 0 });
    };
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
    };
  }, [next]);

  // --- Keyboard shortcuts --------------------------------------------------------------
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (settingsOpen) return; // the dialog handles its own keys (Esc closes it)
      if (event.key === "Escape") {
        event.preventDefault();
        setSettingsTab("font");
        return;
      }
      if (event.key === "Tab" && (preferences.quickRestart || status === "finished")) {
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
  }, [settingsOpen, preferences.quickRestart, status, display.layout, next, retry, flash]);

  // --- Hide the interface while typing ---------------------------------------------------
  const running = status === "running";
  // Auto light mode: if typing drops frames on this machine, the effects get lighter.
  useFrameWatch(running);
  // Focus mode: once typing starts, everything but the text and the live stats fades out.
  // Moving the mouse brings it all back; the next keystroke hides it again.
  useEffect(() => {
    const root = document.documentElement;
    // Background animations pause during a test (appearance.css, canvas-loop.ts).
    if (running) root.dataset.testRunning = "";
    else delete root.dataset.testRunning;
    const focus = running && preferences.hideUiWhileTyping;
    if (focus) root.dataset.typing = "";
    else delete root.dataset.typing;
    if (!focus) {
      return () => {
        delete root.dataset.testRunning;
      };
    }
    let from: { x: number; y: number } | null = null;
    const onMove = (event: MouseEvent) => {
      if (!("typing" in root.dataset)) return;
      // A real move, not a hand resting on the mouse (or a page shift under the pointer).
      from ??= { x: event.screenX, y: event.screenY };
      if (Math.hypot(event.screenX - from.x, event.screenY - from.y) < 6) return;
      from = null;
      delete root.dataset.typing;
    };
    const onKey = (event: KeyboardEvent) => {
      if (!(event.target as HTMLElement | null)?.closest("[data-typing-input]")) return;
      from = null;
      root.dataset.typing = "";
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("keydown", onKey);
      delete root.dataset.typing;
      delete root.dataset.testRunning;
    };
  }, [running, preferences.hideUiWhileTyping]);

  // Each new test glides in: stats, text and keyboard, one after another.
  useLayoutEffect(() => {
    const items = layout.current?.querySelectorAll("[data-enter]");
    // Taking over from the preview: everything is already in place, so nothing glides in.
    if (!motion || !items?.length || previewSeed() !== null) return;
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
  const keyPress = keyPressOf(look, motion !== null);

  // The pace caret runs at the personal best for this exact setup; a finished test that beats
  // it raises the bar for the next one.
  const paceBest = usePaceBest(built.setup, isAuthenticated);
  const recordBest = useTestPreferencesStore((state) => state.recordBest);
  const recordAccuracy = useTestPreferencesStore((state) => state.recordAccuracy);
  const accuracyBest = useTestPreferencesStore((state) => {
    const configKey = configKeyFor(built.setup);
    return configKey ? (state.accuracyBests[configKey] ?? null) : null;
  });
  // New personal records, judged against the bests from before this result (kept with the
  // result they belong to: recording it raises the bests straight after).
  const [records, setRecords] = useState<{
    result: TypingResult;
    wpm: boolean;
    accuracy: boolean;
  } | null>(null);
  if (result && records?.result !== result) {
    const counted = !display.blind;
    setRecords({
      result,
      wpm: counted && paceBest !== null && result.wpm > paceBest,
      accuracy: counted && accuracyBest !== null && result.accuracy > accuracyBest,
    });
  }
  useEffect(() => {
    const configKey = configKeyFor(built.setup);
    if (!result || !configKey || display.blind) return;
    recordBest(configKey, result.wpm);
    recordAccuracy(configKey, result.accuracy);
  }, [result, built.setup, display.blind, recordBest, recordAccuracy]);

  // Without an account, the test is kept on this device until there is one to move it to.
  const kept = useRef<TypingResult | null>(null);
  useEffect(() => {
    if (!result || authLoading || isAuthenticated || kept.current === result) return;
    kept.current = result;
    if (session.flags.size > 0) return;
    keepGuestTest({ setup: built.setup, seed, events: session.engine.events, result });
  }, [result, authLoading, isAuthenticated, session, built.setup, seed]);

  // The completion sound, once per finished test.
  const soundOn = preferences.soundOnKeypress && !preferences.sound.silent;
  const completionSound = useRef(preferences.sound);
  useEffect(() => {
    completionSound.current = preferences.sound;
  }, [preferences.sound]);
  useEffect(() => {
    if (!result || !soundOn) return;
    void loadSoundEngine().then((engine) => {
      engine.playCompletion(completionSound.current);
    });
  }, [result, soundOn]);
  // A stray space as the test ends must not scroll the result away (it looked drawn twice).
  useSwallowAfterFinish(result !== null);
  if (result) {
    return (
      <TypingStage display={look} motion={motion} bare={page}>
        <ResultView
          result={result}
          label={label}
          layout={preferences.keyboardLayout}
          onNext={next}
          onRetry={retry}
          saving={savingState}
          motion={motion}
          records={
            look.celebrateRecords && records?.result === result
              ? { wpm: records.wpm, accuracy: records.accuracy }
              : null
          }
          celebration={{ intensity: look.celebrateIntensity, durationMs: look.celebrateDuration }}
        />
      </TypingStage>
    );
  }

  // The board models Latin layouts only; it would give no guidance for Urdu text, and in
  // the memory challenge it would reveal the hidden letters.
  const boardMode = display.memory || display.direction === "rtl" ? "OFF" : preferences.boardMode;
  const openSettings = (tab: SettingsTab) => () => {
    setSettingsTab(tab);
  };

  // One settings button: in the site header on the test's own page (it fades out with the
  // header while typing), beside the test elsewhere and in fullscreen, where there is no header.
  const settingsButton = (
    <IconButton label="Settings" onClick={openSettings("theme")}>
      {GEAR}
    </IconButton>
  );

  return (
    <TypingStage display={look} motion={motion} bare={page}>
      <div ref={layout} className="flex flex-col gap-4 short:gap-2.5">
        <div className="transition-opacity duration-300 focus-within:opacity-100 hover:opacity-100 typing:opacity-0">
          <TestToolbar
            setup={built.setup}
            onChange={setSetup}
            trailing={
              <>
                <HeaderSlot inline={!page || full}>{settingsButton}</HeaderSlot>
                {page && (
                  <IconButton
                    label={full ? "Exit fullscreen" : "Fullscreen"}
                    onClick={() => {
                      toggleFullscreen();
                      input.current?.focus();
                    }}
                  >
                    <path d={full ? EXIT_FULLSCREEN : FULLSCREEN} />
                  </IconButton>
                )}
              </>
            }
          />
        </div>

        <div data-enter className="mt-6 flex flex-col gap-5 short:mt-5 short:gap-4">
          <TestStats session={session} look={look} blind={display.blind} motion={motion} />
        </div>

        <div
          data-enter
          // The text sits straight on the page: no box, border or padding around it.
          className="relative w-full cursor-text"
          onClick={() => {
            input.current?.focus();
          }}
        >
          <CapsLockNotice />
          <textarea
            data-typing-input
            ref={attachInput}
            aria-label="Type the text shown"
            aria-describedby="test-rules"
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
            <TestText
              session={session}
              display={display}
              hideUntyped={display.memory && !previewActive}
              caretStyle={preferences.caretStyle}
              smoothCaret={preferences.smoothCaret}
              look={look}
              motion={motion}
              composition={composition}
              paceWpm={look.paceCaret ? paceBest : null}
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

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2 transition-opacity duration-300 focus-within:opacity-100 hover:opacity-100 typing:opacity-0 short:mt-5">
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

        {look.showKeyboard && (
          <div data-enter className="hidden justify-center md:flex">
            <TestKeyboard
              session={session}
              mode={boardMode}
              layout={preferences.keyboardLayout}
              numpad={display.layout === "numpad"}
              fingerColors={look.fingerColors}
              motion={motion?.key ?? null}
              keyPress={keyPress}
            />
          </div>
        )}

        <ShortcutHints />
      </div>

      <LazySettings
        tab={settingsTab}
        onTabChange={setSettingsTab}
        onClose={closeSettings}
        preferences={preferences}
        update={update}
        signedIn={isAuthenticated}
      />
    </TypingStage>
  );
}

const TEXT_WIDTH_CLASS = { narrow: "max-w-2xl", normal: "max-w-4xl", wide: "max-w-none" } as const;

/** Live per-key statistics for the heat board while typing (empty before the first key). */
function sessionKeyStats(session: TypingSession) {
  return session.engine.status === "idle" ? {} : session.liveKeyStats();
}

/**
 * The live numbers and the progress bar: the only part of the test that follows the clock
 * (ten updates a second). Everything else re-renders only when a key is typed.
 */
function TestStats({
  session,
  look,
  blind,
  motion,
}: {
  session: TypingSession;
  look: TypingDisplay;
  blind: boolean;
  motion: MotionPreset | null;
}) {
  // After the keystroke's frame: the letter paints first, the numbers follow.
  const snapshot = useDeferredLiveSnapshot(session);
  const running = snapshot.status === "running";
  const committedWords = snapshot.words.filter((item) => item.committed).length;
  return (
    <>
      <LiveStats
        display={look}
        timer={
          snapshot.remainingMs === null
            ? { kind: "words", done: committedWords, total: snapshot.words.length }
            : { kind: "seconds", value: Math.ceil(snapshot.remainingMs / 1000) }
        }
        wpm={running ? snapshot.live.wpm : null}
        accuracy={running && !blind ? snapshot.live.accuracy : null}
        streak={blind ? 0 : session.streak}
        motion={motion}
      />
      {look.showProgress && (
        <ProgressLine
          progress={snapshot.progress}
          remainingMs={running ? snapshot.remainingMs : null}
          motion={motion}
          animation={look.progressAnimation}
        />
      )}
    </>
  );
}

/**
 * The text, apart from the rest of the page. A letter typed inside a word is painted at once
 * by the surface's fast path, and React renders it just after; anything else renders at once.
 */
function TestText({
  session,
  ...props
}: Omit<TypingSurfaceProps, "snapshot" | "fast"> & { session: TypingSession }) {
  const fast = useRef<FastText | null>(null);
  const snapshot = useDeferredText(
    session,
    (previous, next) => (fast.current ? fast.current.patch(previous, next) : false),
    () => {
      fast.current?.revert();
    },
  );
  return <TypingSurface snapshot={snapshot} fast={fast} {...props} />;
}

/** The keyboard guide: the next key follows each keystroke, apart from the rest of the page. */
function TestKeyboard({
  session,
  mode,
  ...props
}: Omit<GridBoardProps, "nextChar" | "keyStats"> & { session: TypingSession }) {
  // The next key lights a frame after the keystroke (the key itself goes down at once).
  const snapshot = useDeferredText(session);
  // The next expected character.
  const word = snapshot.words[snapshot.cursor.word];
  const nextChar =
    snapshot.status === "finished" || !word
      ? null
      : ((word.chars[snapshot.cursor.char]?.state === "extra"
          ? undefined
          : word.chars[snapshot.cursor.char]?.char) ??
        (snapshot.cursor.word === snapshot.words.length - 1 ? null : word.separator));
  return (
    <GridBoard
      mode={mode}
      nextChar={nextChar ?? null}
      keyStats={mode === "HEAT" ? sessionKeyStats(session) : undefined}
      {...props}
    />
  );
}

/** Its children in the site header's toolbar slot, or in place (`inline`, or no header). */
function HeaderSlot({ inline, children }: { inline: boolean; children: ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (inline) return;
    const element = document.getElementById(HEADER_TOOLBAR_ID);
    // Found after mount: the header is rendered on the server, outside this component.
    queueMicrotask(() => {
      setSlot(element);
    });
  }, [inline]);
  if (inline || !slot) return inline ? <>{children}</> : null;
  return createPortal(children, slot);
}
