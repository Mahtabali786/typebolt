"use client";

import type { EngineConfig } from "@typinglab/shared";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { TextAreaField } from "@/components/ui/field";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { cx } from "@/lib/cx";

import { useTypingSession } from "../hooks/use-typing-session";
import { bindTypingInput } from "../lib/input-controller";
import { TypingSession } from "../lib/typing-session";
import { createWordSource } from "../lib/word-source";
import { TestResult } from "./test-result";
import { TypingText } from "./typing-text";

type Mode = "time" | "words" | "custom";

const MODES: readonly { value: Mode; label: string }[] = [
  { value: "time", label: "Time" },
  { value: "words", label: "Words" },
  { value: "custom", label: "Custom" },
];
const DURATIONS = ["15", "30", "60", "120"].map((value) => ({ value, label: value }));
const WORD_COUNTS = ["10", "25", "50"].map((value) => ({ value, label: value }));
const SAMPLE_CUSTOM = "پاکستان زندہ باد";

const newSeed = () => Math.floor(Math.random() * 0x7fffffff);

function buildSession(mode: Mode, amount: number, customText: string, seed: number): TypingSession {
  const source = createWordSource("en", seed);
  if (mode === "time") {
    const config: EngineConfig = { text: source.take(60), mode: "time", durationMs: amount * 1000 };
    return new TypingSession(config, { moreText: source.more });
  }
  const text = mode === "words" ? source.take(amount) : customText.trim() || SAMPLE_CUSTOM;
  return new TypingSession({ text, mode: "words" });
}

/**
 * The typing test: settings, the text, live stats and the result. All typing logic lives in
 * the engine (via TypingSession); this component only wires input and renders snapshots.
 */
export function TypingTest() {
  const [mode, setMode] = useState<Mode>("time");
  const [duration, setDuration] = useState("30");
  const [wordCount, setWordCount] = useState("25");
  const [customText, setCustomText] = useState(SAMPLE_CUSTOM);
  const [seed, setSeed] = useState(newSeed);
  const [focused, setFocused] = useState(false);
  const [composition, setComposition] = useState<string | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  const amount = Number(mode === "time" ? duration : wordCount);
  const { session, snapshot } = useTypingSession(
    () => buildSession(mode, amount, customText, seed),
    `${mode}:${String(amount)}:${String(seed)}:${mode === "custom" ? customText : ""}`,
  );

  const restart = useCallback(() => {
    setSeed(newSeed());
    setComposition(null);
    input.current?.focus();
  }, []);

  // Connect the hidden field to this session's engine.
  useEffect(() => {
    const element = input.current;
    if (!element) return;
    return bindTypingInput(element, {
      onAction: (action) => {
        session.handle(action);
      },
      onFlag: (flag) => {
        session.flag(flag);
      },
      onComposition: setComposition,
    });
  }, [session]);

  // Tab restarts; any printable key focuses the test when it lost focus.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Tab") {
        event.preventDefault();
        restart();
        return;
      }
      const target = event.target as HTMLElement | null;
      const typingElsewhere =
        target?.closest("input, textarea, select, [contenteditable]") && target !== input.current;
      if (!typingElsewhere && event.key.length === 1 && !event.ctrlKey && !event.metaKey) {
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [restart]);

  const result = session.result;
  const running = snapshot.status === "running";
  const seconds = Math.ceil(((snapshot.remainingMs ?? snapshot.elapsedMs) || 0) / 1000);

  return (
    <div className="flex flex-col gap-8">
      <div
        className={cx(
          "flex flex-wrap items-center justify-center gap-3 transition-opacity",
          running && "pointer-events-none opacity-0",
        )}
      >
        <SegmentedControl label="Test mode" options={MODES} value={mode} onChange={setMode} />
        {mode === "time" && (
          <SegmentedControl
            label="Duration in seconds"
            options={DURATIONS}
            value={duration}
            onChange={setDuration}
          />
        )}
        {mode === "words" && (
          <SegmentedControl
            label="Word count"
            options={WORD_COUNTS}
            value={wordCount}
            onChange={setWordCount}
          />
        )}
      </div>

      {mode === "custom" && snapshot.status === "idle" && (
        <TextAreaField
          label="Custom text"
          rows={2}
          dir="auto"
          value={customText}
          hint="Any language or script, e.g. Urdu with diacritics. Words are separated by spaces."
          onChange={(event) => {
            setCustomText(event.target.value);
          }}
        />
      )}

      {result ? (
        <>
          <TestResult result={result} />
          <div>
            <Button onClick={restart}>
              Next test{" "}
              <kbd className="rounded border border-accent-fg/30 px-1 font-mono text-[11px]">
                tab
              </kbd>
            </Button>
          </div>
        </>
      ) : (
        <>
          <div className="flex items-baseline gap-6 tabular-nums" aria-live="off">
            <span className="text-3xl font-semibold text-accent">
              {mode === "time"
                ? seconds
                : `${String(snapshot.cursor.word)}/${String(snapshot.words.length)}`}
            </span>
            {running && (
              <>
                <span className="text-sm text-fg-muted">
                  wpm <span className="font-semibold text-fg">{Math.round(snapshot.live.wpm)}</span>
                </span>
                <span className="text-sm text-fg-muted">
                  accuracy{" "}
                  <span className="font-semibold text-fg">
                    {snapshot.live.accuracy.toFixed(1)}%
                  </span>
                </span>
              </>
            )}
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
              <TypingText snapshot={snapshot} composition={composition} />
            </div>
            {!focused && (
              <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-fg-muted">
                Click here or start typing to focus
              </p>
            )}
          </div>

          <p className="text-center text-xs text-fg-muted">
            <kbd className="rounded border border-border px-1 font-mono">tab</kbd> restart
          </p>
        </>
      )}
    </div>
  );
}
