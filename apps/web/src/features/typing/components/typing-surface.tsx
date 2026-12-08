"use client";

import type {
  CaretStyle,
  CharState,
  EngineSnapshot,
  TestDisplay,
  TypingDisplay,
} from "@typinglab/shared";
import { gsap } from "gsap";
import { useLayoutEffect, useMemo, useRef, type ReactNode } from "react";

import { cx } from "@/lib/cx";

import { TYPING_FONT_INFO } from "../lib/fonts";
import type { MotionPreset } from "../lib/motion";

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

const BLINK_SECONDS = { off: 0, slow: 1.6, normal: 1.1, fast: 0.7 } as const;

/** Words rendered at once: enough for the visible lines plus room to scroll. */
const WINDOW = 160;
const WINDOW_STEP = 40;

export type SurfaceLook = Pick<
  TypingDisplay,
  "font" | "fontSize" | "lineHeight" | "visibleLines" | "caretBlink"
>;

export interface TypingSurfaceProps {
  snapshot: EngineSnapshot;
  display: TestDisplay;
  /** Memory challenge after the preview: hide everything not typed yet. */
  hideUntyped: boolean;
  caretStyle: CaretStyle;
  /** The caret glides between characters (with motion on). */
  smoothCaret: boolean;
  look: SurfaceLook;
  /** Animation timings, or null for none (motion off or reduced motion). */
  motion: MotionPreset | null;
  composition: string | null;
  /** Other racers in the same text (races only). */
  ghosts?: readonly GhostCursor[] | undefined;
}

/** Another typist's position in the same text (a race opponent), drawn as a faint cursor. */
export interface GhostCursor {
  key: string;
  label: string;
  /** Characters typed, counted like `typedCharCount`: each word plus its separator. */
  at: number;
}

interface CaretBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Where the caret goes for a style, from the box of the character it sits on. */
function caretBox(style: CaretStyle, target: HTMLElement, fontPx: number, rtl: boolean): CaretBox {
  const x = target.offsetLeft;
  const y = target.offsetTop;
  const width = target.offsetWidth;
  const height = target.offsetHeight;
  if (style === "UNDERLINE") {
    const thickness = Math.max(2, Math.round(fontPx * 0.1));
    return { x, y: y + height - thickness, width, height: thickness };
  }
  if (style === "BLOCK") return { x, y, width, height };
  const bar = Math.max(2, Math.round(fontPx * 0.09));
  const tall = height * 0.86;
  return {
    // On the logical start side of the character (right side for right-to-left text).
    x: rtl ? x + width - bar / 2 : x - bar / 2,
    y: y + (height - tall) / 2,
    width: bar,
    height: tall,
  };
}

/**
 * Renders the engine's view of the text. It never decides what is correct: every state
 * comes from the snapshot; this component only maps states to presentation, according to
 * the challenge's display rules (reverse, blind, memory), and animates the caret, the line
 * scroll and each keystroke with GSAP.
 */
export function TypingSurface({
  snapshot,
  display,
  hideUntyped,
  caretStyle,
  smoothCaret,
  look,
  motion,
  composition,
  ghosts,
}: TypingSurfaceProps) {
  const inner = useRef<HTMLDivElement>(null);
  const caret = useRef<HTMLDivElement>(null);
  const currentWord = useRef<HTMLSpanElement>(null);
  const scroll = useRef({ offset: 0, start: 0 });
  const last = useRef<{ target: HTMLElement | null; errors: number; placed: boolean }>({
    target: null,
    errors: 0,
    placed: false,
  });
  const { cursor, status } = snapshot;
  const isCode = display.layout === "code";
  const rtl = display.direction === "rtl";

  // Render a window of words that advances in steps, so long timed tests stay fast.
  const start = isCode
    ? 0
    : Math.max(0, Math.floor((cursor.word - 20) / WINDOW_STEP) * WINDOW_STEP);
  const words = isCode ? snapshot.words : snapshot.words.slice(start, start + WINDOW);

  // Where each word starts in typed characters (a word plus its separator), so another
  // racer's typed count maps to a character on screen.
  const wordStarts = useMemo(() => {
    const starts: number[] = [];
    let total = 0;
    for (const word of snapshot.words) {
      starts.push(total);
      total += word.chars.length + 1;
    }
    return starts;
  }, [snapshot.words]);
  const ghostRefs = useRef(new Map<string, HTMLDivElement>());

  // Racer cursors: placed on the character each one will type next; hidden when that
  // character is outside the rendered window.
  useLayoutEffect(() => {
    const root = inner.current;
    if (!root || !ghosts) return;
    for (const ghost of ghosts) {
      const element = ghostRefs.current.get(ghost.key);
      if (!element) continue;
      const target = root.querySelector<HTMLElement>(`[data-at="${String(ghost.at)}"]`);
      if (!target) {
        element.style.visibility = "hidden";
        continue;
      }
      element.style.visibility = "visible";
      element.style.transform = `translate(${String(
        rtl ? target.offsetLeft + target.offsetWidth : target.offsetLeft,
      )}px, ${String(target.offsetTop)}px)`;
      element.style.height = `${String(target.offsetHeight)}px`;
    }
  });

  // Scroll so the current line is the second visible one (the first with only two lines).
  useLayoutEffect(() => {
    const element = inner.current;
    if (isCode || !element) return;
    const lineHeight = parseFloat(getComputedStyle(element).lineHeight);
    const top = currentWord.current?.offsetTop ?? 0;
    const offset = Math.max(0, top - (look.visibleLines > 2 ? lineHeight : 0));
    const windowMoved = scroll.current.start !== start;
    scroll.current.start = start;
    if (offset === scroll.current.offset && !windowMoved) return;
    scroll.current.offset = offset;
    // A moved window replaces the words above: jump, or the text would visibly slide.
    if (motion && !windowMoved) gsap.to(element, { y: -offset, ...motion.line, overwrite: true });
    else gsap.set(element, { y: -offset });
  }, [cursor.word, start, isCode, look, snapshot.words.length, motion]);

  // The caret: one element that travels to the next character.
  useLayoutEffect(() => {
    const element = caret.current;
    const target = inner.current?.querySelector<HTMLElement>("[data-caret]") ?? null;
    if (!element) return;
    if (!target || caretStyle === "OFF" || status === "finished") {
      gsap.set(element, { autoAlpha: 0 });
      return;
    }
    const fontPx = parseFloat(getComputedStyle(target).fontSize);
    const box = caretBox(caretStyle, target, fontPx, rtl);
    const glide = motion && smoothCaret && last.current.placed;
    gsap.set(element, { autoAlpha: caretStyle === "BLOCK" ? 0.3 : 1 });
    if (glide) gsap.to(element, { ...box, ...motion.caret, overwrite: true });
    else gsap.set(element, box);
    last.current.placed = true;
  });

  // Keystroke feedback: a correct character pops, a mistake shakes the word.
  useLayoutEffect(() => {
    const previous = last.current;
    const target = inner.current?.querySelector<HTMLElement>("[data-caret]") ?? null;
    const errors = snapshot.live.errors;
    if (motion && status !== "idle") {
      if (errors > previous.errors && motion.shake && currentWord.current) {
        gsap.fromTo(
          currentWord.current,
          { x: 0 },
          {
            x: motion.shake.x,
            duration: motion.shake.duration / 4,
            repeat: 3,
            yoyo: true,
            ease: "sine.inOut",
            clearProps: "transform",
          },
        );
      } else if (
        motion.pop &&
        previous.target &&
        previous.target !== target &&
        previous.target.isConnected &&
        previous.target.dataset.state === "correct"
      ) {
        // Characters are inline; transforms need a box, so give it one for the pop.
        gsap.fromTo(
          previous.target,
          { display: "inline-block", y: motion.pop.y, scale: motion.pop.scale },
          {
            y: 0,
            scale: 1,
            duration: motion.pop.duration,
            ease: motion.pop.ease,
            clearProps: "display,transform",
          },
        );
      }
    }
    last.current = { ...last.current, target, errors };
  }, [snapshot, motion, status]);

  const stateClass = (state: CharState) => {
    if (hideUntyped && (state === "untyped" || state === "missed")) return "text-transparent";
    return (display.blind ? BLIND_CLASS : STATE_CLASS)[state];
  };
  const blink = status === "idle" ? BLINK_SECONDS[look.caretBlink] : 0;

  return (
    // data-status and data-current let end-to-end tests type word by word, like a person.
    <div
      data-testid="typing-surface"
      data-status={status}
      dir={display.direction}
      lang={rtl ? "ur" : undefined}
      // Code scrolls: keyboard users must be able to reach it to scroll it (WCAG 2.1.1).
      {...(isCode && { tabIndex: 0, role: "region", "aria-label": "Code to type" })}
      className={cx(
        "relative select-none",
        isCode ? "max-h-[60vh] overflow-y-auto" : "overflow-hidden",
      )}
      style={{
        // Code keeps its columns: a proportional font choice falls back to monospace there.
        fontFamily:
          TYPING_FONT_INFO[
            isCode && !TYPING_FONT_INFO[look.font].mono ? "jetbrains-mono" : look.font
          ].family,
        // Never wider than the screen allows on phones.
        fontSize: `clamp(15px, 5.2vw, ${String(look.fontSize)}px)`,
        lineHeight: look.lineHeight,
        ...(!isCode && { height: `${String(look.visibleLines * look.lineHeight)}em` }),
      }}
    >
      <div
        ref={inner}
        className={cx("relative", isCode ? "whitespace-pre [tab-size:4]" : "break-words")}
      >
        <div
          ref={caret}
          aria-hidden="true"
          className={cx(
            "pointer-events-none invisible absolute top-0 left-0 bg-accent",
            caretStyle === "UNDERLINE" || caretStyle === "BAR"
              ? "rounded-full"
              : "rounded-[0.15em]",
          )}
          style={
            blink > 0
              ? { animation: `tl-caret-blink ${String(blink)}s step-end infinite` }
              : undefined
          }
        />
        {ghosts?.map((ghost) => (
          <div
            key={ghost.key}
            ref={(element) => {
              if (element) ghostRefs.current.set(ghost.key, element);
              else ghostRefs.current.delete(ghost.key);
            }}
            aria-hidden="true"
            className="pointer-events-none invisible absolute top-0 left-0 w-0.5 rounded-full bg-fg-subtle/70 transition-transform duration-500 ease-out"
          >
            <span className="absolute top-full left-0 rounded bg-surface-muted px-1 font-sans text-[10px] leading-tight whitespace-nowrap text-fg-muted">
              {ghost.label}
            </span>
          </div>
        ))}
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
                  committedWrong &&
                    "underline decoration-error/70 decoration-wavy decoration-1 underline-offset-[0.35em]",
                )}
              >
                {shown.map((char, position) => (
                  <span
                    key={position}
                    data-at={
                      ghosts
                        ? (wordStarts[index] ?? 0) +
                          (display.reverse ? typingOrder.length - 1 - position : position)
                        : undefined
                    }
                    data-state={char.state}
                    data-caret={position === caretAt ? "" : undefined}
                    className={stateClass(char.state)}
                  >
                    {position === caretAt && preview}
                    {char.char}
                  </span>
                ))}
              </span>
              {!isLast && (
                <Separator
                  at={ghosts ? (wordStarts[index] ?? 0) + typingOrder.length : undefined}
                  kind={word.separator}
                  layout={display.layout}
                  caret={caretOnSeparator}
                  preview={caretOnSeparator ? preview : null}
                />
              )}
              {isLast && caretOnSeparator && <span data-caret="">{preview}&nbsp;</span>}
            </span>
          );
        })}
      </div>
    </div>
  );
}

function Separator({
  at: position,
  kind,
  layout,
  caret,
  preview,
}: {
  /** Typed-character index, when racer cursors need it. */
  at?: number | undefined;
  kind: " " | "\n";
  layout: TestDisplay["layout"];
  caret: boolean;
  preview: ReactNode;
}) {
  const at = { ...(caret && { "data-caret": "" }), "data-at": position };
  if (kind === "\n") {
    const mark = (
      <span {...at} className="text-fg-subtle/70">
        {preview}↵
      </span>
    );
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
  return (
    <span {...at} className="inline-block min-w-[0.55em]">
      {preview}{" "}
    </span>
  );
}
