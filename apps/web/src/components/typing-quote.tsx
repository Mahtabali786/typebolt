"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

/** Short lines about practice, typed out one after another. */
const QUOTES = [
  "Speed follows accuracy. Type it right first.",
  "Slow is smooth, and smooth is fast.",
  "Small keystrokes, every day, make fast hands.",
  "Every word you type is practice for the next.",
] as const;

/** Time per key: a steady, human rhythm with a little variation. */
const KEY_MS = 62;
const JITTER_MS = 38;
/** A beat after each word, as a typist's hands reach for the next. */
const SPACE_MS = 90;
/** How long a finished line stays before the next. */
const HOLD_MS = 2600;
/** Clearing the line, one key at a time but quick. */
const ERASE_MS = 18;

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const prefersReducedMotion = () => matchMedia(REDUCED_MOTION).matches;
function subscribeReducedMotion(onChange: () => void) {
  const query = matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => {
    query.removeEventListener("change", onChange);
  };
}

/**
 * A quote typed out like a test in progress: the typed part in ink, the caret, then the rest
 * faint. Each finished line holds, clears, and the next is typed. With reduced motion the
 * first quote simply shows, fully typed.
 */
export function TypingQuote({ className }: { className?: string }) {
  const [quote, setQuote] = useState(0);
  const [typed, setTyped] = useState(0);
  const [erasing, setErasing] = useState(false);
  const still = useSyncExternalStore(subscribeReducedMotion, prefersReducedMotion, () => false);

  const text = QUOTES[quote] ?? QUOTES[0];

  useEffect(() => {
    if (still) return;
    let delay: number;
    let step: () => void;
    if (erasing) {
      if (typed === 0) {
        delay = 320;
        step = () => {
          setErasing(false);
          setQuote((current) => (current + 1) % QUOTES.length);
        };
      } else {
        delay = ERASE_MS;
        step = () => {
          setTyped((count) => count - 1);
        };
      }
    } else if (typed >= text.length) {
      delay = HOLD_MS;
      step = () => {
        setErasing(true);
      };
    } else {
      delay = KEY_MS + Math.random() * JITTER_MS + (text[typed - 1] === " " ? SPACE_MS : 0);
      step = () => {
        setTyped((count) => count + 1);
      };
    }
    const timer = window.setTimeout(step, delay);
    return () => {
      window.clearTimeout(timer);
    };
  }, [typed, erasing, text, still]);

  const shown = still ? text.length : typed;
  // The caret blinks while it waits (a finished line, or between lines), steady while typing.
  const waiting = still || shown === text.length || (erasing && shown === 0);

  return (
    <p className={className}>
      <span className="text-fg/75">{text.slice(0, shown)}</span>
      <span
        className={`mx-px inline-block h-[1.1em] w-[2px] translate-y-[0.18em] rounded-full bg-accent ${waiting ? "animate-[tl-quote-caret_1.05s_step-end_infinite]" : ""}`}
      />
      <span className="text-fg-subtle/60">{text.slice(shown)}</span>
    </p>
  );
}
