"use client";

import type {
  CaretStyle,
  CharState,
  EngineSnapshot,
  TestDisplay,
  TextSize,
} from "@typinglab/shared";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { cx } from "@/lib/cx";

const STATE_CLASS: Record<CharState, string> = {
  correct: "text-fg",
  incorrect: "text-error",
  pending: "text-warning",
  untyped: "text-fg-subtle",
  missed: "text-fg-subtle underline decoration-error decoration-2 underline-offset-[0.3em]",
  extra: "text-error/60",
};

/** Blind typing shows that you typed, never whether it was right. */
const BLIND_CLASS: Record<CharState, string> = {
  correct: "text-fg",
  incorrect: "text-fg",
  pending: "text-fg",
  extra: "text-fg",
  untyped: "text-fg-subtle",
  missed: "text-fg-subtle",
};

const SIZE_CLASS: Record<TextSize, string> = {
  SMALL: "text-lg sm:text-xl",
  MEDIUM: "text-xl sm:text-2xl",
  LARGE: "text-2xl sm:text-3xl",
};

/** Caret drawn on the next character (logical "start" side, so it also works right-to-left). */
const CARET_CLASS: Record<CaretStyle, string> = {
  UNDERLINE: "shadow-[inset_0_-0.12em_0_var(--color-accent)]",
  BAR: "relative before:absolute before:inset-y-[0.12em] before:-start-[0.06em] before:w-[0.1em] before:rounded-full before:bg-accent",
  BLOCK: "rounded-[0.15em] bg-accent/25",
};

/** Words rendered at once: enough for three visible lines plus room to scroll. */
const WINDOW = 160;
const WINDOW_STEP = 40;

export interface TypingSurfaceProps {
  snapshot: EngineSnapshot;
  display: TestDisplay;
  /** Memory challenge after the preview: hide everything not typed yet. */
  hideUntyped: boolean;
  caretStyle: CaretStyle;
  textSize: TextSize;
  composition: string | null;
}

/**
 * Renders the engine's view of the text. It never decides what is correct: every state
 * comes from the snapshot; this component only maps states to presentation, according to
 * the challenge's display rules (reverse, blind, memory).
 */
export function TypingSurface({
  snapshot,
  display,
  hideUntyped,
  caretStyle,
  textSize,
  composition,
}: TypingSurfaceProps) {
  const inner = useRef<HTMLDivElement>(null);
  const currentWord = useRef<HTMLSpanElement>(null);
  const [offset, setOffset] = useState(0);
  const { cursor, status } = snapshot;
  const isCode = display.layout === "code";

  // Render a window of words that advances in steps, so long timed tests stay fast.
  const start = isCode
    ? 0
    : Math.max(0, Math.floor((cursor.word - 20) / WINDOW_STEP) * WINDOW_STEP);
  const words = isCode ? snapshot.words : snapshot.words.slice(start, start + WINDOW);

  // Keep the current line as the second visible line (measured before paint: no jumps).
  useLayoutEffect(() => {
    if (isCode || !inner.current || !currentWord.current) return;
    const lineHeight = parseFloat(getComputedStyle(inner.current).lineHeight);
    const top = currentWord.current.offsetTop;
    setOffset(Math.max(0, top - lineHeight));
  }, [cursor.word, start, isCode, textSize, snapshot.words.length]);

  const stateClass = (state: CharState) => {
    if (hideUntyped && (state === "untyped" || state === "missed")) return "text-transparent";
    return (display.blind ? BLIND_CLASS : STATE_CLASS)[state];
  };
  const caretClass = cx(CARET_CLASS[caretStyle], status === "idle" && "animate-pulse");

  return (
    // data-status and data-current let end-to-end tests type word by word, like a person.
    <div
      data-testid="typing-surface"
      data-status={status}
      dir={display.direction}
      lang={display.direction === "rtl" ? "ur" : undefined}
      // Code scrolls: keyboard users must be able to reach it to scroll it (WCAG 2.1.1).
      {...(isCode && { tabIndex: 0, role: "region", "aria-label": "Code to type" })}
      className={cx(
        "relative font-mono leading-[1.75] select-none",
        SIZE_CLASS[textSize],
        isCode ? "max-h-[60vh] overflow-y-auto" : "h-[calc(3*1.75em)] overflow-hidden",
      )}
    >
      <div
        ref={inner}
        className={cx(
          "transition-transform duration-150",
          isCode ? "whitespace-pre [tab-size:4]" : "break-words",
        )}
        style={isCode ? undefined : { transform: `translateY(-${String(offset)}px)` }}
      >
        {words.map((word, offset_) => {
          const index = start + offset_;
          const isCurrent = index === cursor.word && status !== "finished";
          const typingOrder = word.chars;
          const shown = display.reverse ? [...typingOrder].reverse() : typingOrder;
          const caretAt =
            isCurrent && cursor.char < typingOrder.length
              ? display.reverse
                ? typingOrder.length - 1 - cursor.char
                : cursor.char
              : -1;
          const caretOnSeparator = isCurrent && cursor.char >= typingOrder.length;
          const isLast = index === snapshot.words.length - 1;
          const committedWrong = word.committed && !word.correct && !display.blind;

          const preview: ReactNode =
            composition && isCurrent ? (
              <span className="text-fg-muted underline">{composition}</span>
            ) : null;

          return (
            <span key={index}>
              {isCode && word.indent && <span aria-hidden="true">{word.indent}</span>}
              <span
                ref={isCurrent ? currentWord : undefined}
                data-current={isCurrent ? "" : undefined}
                className={cx(
                  "rounded-[0.2em]",
                  !isCode && "inline-block",
                  isCurrent && "bg-surface-muted/70",
                  committedWrong &&
                    "underline decoration-error/70 decoration-wavy decoration-1 underline-offset-[0.35em]",
                )}
              >
                {shown.map((char, position) => (
                  <span
                    key={position}
                    className={cx(stateClass(char.state), position === caretAt && caretClass)}
                  >
                    {position === caretAt && preview}
                    {char.char}
                  </span>
                ))}
              </span>
              {!isLast && (
                <Separator
                  kind={word.separator}
                  layout={display.layout}
                  caret={caretOnSeparator ? caretClass : null}
                  preview={caretOnSeparator ? preview : null}
                />
              )}
              {isLast && caretOnSeparator && <span className={caretClass}>{preview}&nbsp;</span>}
            </span>
          );
        })}
      </div>
    </div>
  );
}

function Separator({
  kind,
  layout,
  caret,
  preview,
}: {
  kind: " " | "\n";
  layout: TestDisplay["layout"];
  caret: string | null;
  preview: ReactNode;
}) {
  if (kind === "\n") {
    const mark = <span className={cx("text-fg-subtle/70", caret)}>{preview}↵</span>;
    // Code keeps real line breaks; the numpad layout shows Enter as a marker in the row.
    return layout === "code" ? (
      <>
        {mark}
        {"\n"}
      </>
    ) : (
      <span className="me-[0.6em]">{mark}</span>
    );
  }
  return <span className={cx("inline-block min-w-[0.55em]", caret)}>{preview} </span>;
}
