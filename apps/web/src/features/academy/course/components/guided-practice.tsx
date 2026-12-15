"use client";

import {
  buildTest,
  DEFAULT_TEST_SETUP,
  keyLabel,
  testSetupSchema,
  type EngineSnapshot,
} from "@typinglab/shared";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { useTypingInput } from "@/features/typing/hooks/use-typing-input";
import { useTypingPreferences } from "@/features/typing/hooks/use-typing-preferences";
import { useTypingSession } from "@/features/typing/hooks/use-typing-session";
import { TypingSession } from "@/features/typing/lib/typing-session";
import { cx } from "@/lib/cx";

import { recordGuidedKeys } from "../lib/course-store";
import { KeyboardHands, type WrongKey } from "./keyboard-hands";

/** Pause on a finished step before the next one appears. */
const ADVANCE_MS = 550;

/** The characters of a snapshot in order, separators included, with their state. */
function characters(snapshot: EngineSnapshot) {
  const chars: { char: string; state: "done" | "current" | "todo" }[] = [];
  const { word: cursorWord, char: cursorChar } = snapshot.cursor;
  snapshot.words.forEach((word, wordIndex) => {
    word.chars.forEach((item, index) => {
      const before = wordIndex < cursorWord || (wordIndex === cursorWord && index < cursorChar);
      const here = wordIndex === cursorWord && index === cursorChar;
      chars.push({ char: item.char, state: before ? "done" : here ? "current" : "todo" });
    });
    if (wordIndex < snapshot.words.length - 1) {
      const here = wordIndex === cursorWord && cursorChar >= word.chars.length;
      chars.push({
        char: word.separator,
        state: wordIndex < cursorWord ? "done" : here ? "current" : "todo",
      });
    }
  });
  return chars;
}

function nextCharOf(snapshot: EngineSnapshot): string | null {
  if (snapshot.status === "finished") return null;
  const word = snapshot.words[snapshot.cursor.word];
  if (!word) return null;
  return (
    word.chars[snapshot.cursor.char]?.char ??
    (snapshot.cursor.word === snapshot.words.length - 1 ? null : word.separator)
  );
}

/**
 * One guided step: a few characters typed with the keyboard and hands leading. A wrong key
 * doesn't advance; the right key and finger nudge. Finished steps move on by themselves.
 */
function GuidedStep({
  text,
  onDone,
}: {
  text: string;
  onDone: (stats: { errors: number }) => void;
}) {
  const { preferences } = useTypingPreferences();
  const input = useRef<HTMLTextAreaElement>(null);
  const [focused, setFocused] = useState(false);
  const [wrong, setWrong] = useState<WrongKey | null>(null);
  const lastKey = useRef("");

  const built = useMemo(
    () =>
      buildTest(
        testSetupSchema.parse({
          ...DEFAULT_TEST_SETUP,
          mode: "custom",
          customText: text,
          language: "en",
          stopOnError: true,
        }),
        1,
      ),
    [text],
  );
  const { session, snapshot } = useTypingSession(
    () => new TypingSession(built.engine),
    `guided:${text}`,
    { ticks: false },
  );
  useTypingInput(input, session, {
    blocked: false,
    preferences,
    onFirstInput: noop,
    onComposition: noop,
    flash: noop,
  });

  // Which key was pressed, for the red flash on a mistake.
  useEffect(() => {
    const element = input.current;
    if (!element) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.length === 1) lastKey.current = event.key;
    };
    element.addEventListener("keydown", onKeyDown);
    return () => {
      element.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const chars = characters(snapshot);
  const current = chars.findIndex((item) => item.state === "current");
  const errors = snapshot.live.errors;
  const seenErrors = useRef(errors);
  const [wrongAt, setWrongAt] = useState(-1);
  useEffect(() => {
    if (errors > seenErrors.current) {
      setWrong((previous) => ({ char: lastKey.current, tick: (previous?.tick ?? 0) + 1 }));
      setWrongAt(current);
    }
    seenErrors.current = errors;
  }, [errors, current]);

  const finished = snapshot.status === "finished";
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    if (!finished) return;
    recordGuidedKeys(session.liveKeyStats());
    const timer = setTimeout(() => {
      done.current({ errors: session.result?.errors ?? 0 });
    }, ADVANCE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [finished, session]);

  const next = nextCharOf(snapshot);
  const missed = wrong !== null && wrongAt === current;

  return (
    <div className="flex flex-col items-center gap-6">
      <div
        className={cx(
          "relative w-full cursor-text rounded-2xl border border-border bg-surface px-4 py-6 text-center sm:py-8",
          finished && "ac-step-done border-success/50",
        )}
        onClick={() => {
          input.current?.focus();
        }}
      >
        <textarea
          ref={input}
          aria-label={`Type: ${text}`}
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
        <p
          className={cx(
            "text-4xl font-semibold tracking-wide whitespace-pre-wrap sm:text-5xl",
            !focused && "opacity-40",
          )}
          aria-hidden="true"
        >
          {chars.map((item, index) => (
            <span
              // A new mistake remounts the current character, replaying its nudge.
              key={
                item.state === "current" ? `${String(index)}:${String(wrong?.tick ?? 0)}` : index
              }
              className="ac-char"
              data-state={item.state}
              data-wrong={item.state === "current" && missed ? "" : undefined}
            >
              {item.char === " " ? " " : item.char}
            </span>
          ))}
        </p>
        {!focused && !finished && (
          <p className="pointer-events-none absolute inset-x-0 bottom-2 text-xs text-fg-muted">
            Click here or start typing
          </p>
        )}
      </div>
      <KeyboardHands char={next} wrong={wrong} />
      {missed && next !== null && (
        <p className="-mt-3 text-sm text-error" role="status">
          Not quite: press {next === " " ? "space" : next}.
        </p>
      )}
    </div>
  );
}

const noop = () => undefined;

/**
 * Guided practice: the lesson's steps one after another (f, ff, fjf…). Each step must be
 * typed correctly to move on, so the learner always finishes with the right movement.
 */
export function GuidedPractice({
  steps,
  onComplete,
}: {
  steps: readonly string[];
  onComplete: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [clean, setClean] = useState(0);
  const step = steps[index];

  const advance = useCallback(
    ({ errors }: { errors: number }) => {
      if (errors === 0) setClean((count) => count + 1);
      if (index + 1 >= steps.length) onComplete();
      else setIndex(index + 1);
    },
    [index, steps.length, onComplete],
  );

  if (step === undefined) return null;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <p className="text-fg-muted">
          Step <span className="font-semibold text-fg tabular-nums">{index + 1}</span> of{" "}
          {steps.length}
          {clean > 0 && <span className="ms-2 text-success">· {clean} without a slip</span>}
        </p>
        <div className="flex items-center gap-1" aria-hidden="true">
          {steps.map((item, at) => (
            <span
              key={`${item}-${String(at)}`}
              className={cx(
                "h-1.5 w-4 rounded-full sm:w-6",
                at < index ? "bg-success" : at === index ? "bg-accent" : "bg-surface-muted",
              )}
            />
          ))}
        </div>
        <Button variant="ghost" className="h-8 px-2.5 text-xs" onClick={onComplete}>
          Skip to practice →
        </Button>
      </div>
      <GuidedStep key={`${String(index)}:${step}`} text={step} onDone={advance} />
      <p className="sr-only" aria-live="polite">
        Type {Array.from(step, keyLabel).join(", ")}
      </p>
    </div>
  );
}
