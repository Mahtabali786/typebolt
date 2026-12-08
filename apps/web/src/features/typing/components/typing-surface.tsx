"use client";

import type {
  CaretStyle,
  CharState,
  EngineSnapshot,
  RaceEffect,
  TestDisplay,
  TypingDisplay,
} from "@typinglab/shared";
import { gsap } from "gsap";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { cx } from "@/lib/cx";

import { TYPING_FONT_INFO } from "../lib/fonts";
import { useReducedMotion, type MotionPreset } from "../lib/motion";
import { EffectsEngine, effectMode, playRivalChar, playTypedChar } from "../lib/typing-effects";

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
  | "font"
  | "fontSize"
  | "lineHeight"
  | "visibleLines"
  | "caretBlink"
  | "caretEffect"
  | "motion"
  | "typingEffects"
  | "typingEffect"
  | "typingEffectRandom"
  | "typingEffectSpeed"
  | "typingEffectIntensity"
  | "particleDensity"
  | "keystrokeEffect"
  | "gentleEffects"
  | "rivalEffects"
>;

/** Most racer-caret steps that play effects at once (updates come twice a second). */
const RIVAL_EFFECTS_PER_STEP = 6;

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
  /** The racer's own colour (CSS), so each caret matches their avatar and track. */
  color?: string | undefined;
  /** The racer's typing effect, played where their caret passes. */
  effect?: RaceEffect | undefined;
}

interface CaretBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * An element's layout box inside `root`, in root's own coordinates.
 *
 * `offsetLeft`/`offsetTop` are measured from the element's `offsetParent`, and a transformed
 * ancestor (a word shaking after a mistake, a letter popping) becomes that offset parent.
 * Reading the offsets alone then placed the caret relative to the word instead of the text,
 * at the top-left of the text, usually scrolled out of view: the caret "disappeared". Summing
 * the offsets up the chain to `root` gives the untransformed layout position in every case.
 */
export function layoutBox(target: HTMLElement, root: HTMLElement): CaretBox | null {
  let x = 0;
  let y = 0;
  let node: Element | null = target;
  while (node && node !== root) {
    if (!(node instanceof HTMLElement)) return null;
    x += node.offsetLeft;
    y += node.offsetTop;
    node = node.offsetParent;
  }
  // Not inside root (or not rendered): there is no position to show.
  if (node !== root) return null;
  return { x, y, width: target.offsetWidth, height: target.offsetHeight };
}

/** Where the caret goes for a style, from the box of the character it sits on. */
function caretBox(
  style: CaretStyle,
  char: CaretBox,
  fontPx: number,
  rtl: boolean,
  thin: boolean,
): CaretBox {
  const { x, y, width, height } = char;
  if (style === "UNDERLINE") {
    const thickness = thin ? 1 : Math.max(2, Math.round(fontPx * 0.1));
    return { x, y: y + height - thickness, width, height: thickness };
  }
  if (style === "BLOCK") return { x, y, width, height };
  const bar = thin
    ? Math.max(1, Math.round(fontPx * 0.05))
    : Math.max(2, Math.round(fontPx * 0.09));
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

  // Typing effects, drawn on a canvas over the text (lib/typing-effects.ts). Never while
  // typing blind: an effect on correct characters would tell right from wrong.
  const canvas = useRef<HTMLCanvasElement>(null);
  const effects = useRef<EffectsEngine | null>(null);
  const typedCount = useRef(0);
  const reducedMotion = useReducedMotion();
  const fxMode = display.blind ? "off" : effectMode(look, reducedMotion);
  useEffect(() => {
    const element = canvas.current;
    if (!element || fxMode === "off") return;
    const engine = new EffectsEngine(element);
    effects.current = engine;
    const observer = new ResizeObserver(() => {
      engine.resize();
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      engine.destroy();
      effects.current = null;
    };
  }, [fxMode]);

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
  /** Where each racer caret was last placed, to glide along a line but jump between lines. */
  const ghostPlaced = useRef(new Map<string, { y: number; at: number }>());

  // The text reflows without a keystroke when the box resizes (window, phone rotation, a
  // scrollbar appearing) or a web font finishes loading. Each reflow moves every character,
  // so the caret, the racer cursors and the line scroll are placed again, without gliding.
  const [layoutVersion, setLayoutVersion] = useState(0);
  const snapNext = useRef(false);
  useEffect(() => {
    const element = inner.current;
    if (!element) return;
    let width = element.offsetWidth;
    const relayout = () => {
      snapNext.current = true;
      setLayoutVersion((version) => version + 1);
    };
    const observer = new ResizeObserver(() => {
      if (element.offsetWidth === width) return;
      width = element.offsetWidth;
      relayout();
    });
    observer.observe(element);
    document.fonts.addEventListener("loadingdone", relayout);
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener("loadingdone", relayout);
    };
  }, []);

  // Racer cursors: placed on the character each one will type next; hidden when that
  // character is outside the rendered window.
  useLayoutEffect(() => {
    const root = inner.current;
    if (!root || !ghosts) return;
    for (const ghost of ghosts) {
      const element = ghostRefs.current.get(ghost.key);
      if (!element) continue;
      const target = root.querySelector<HTMLElement>(`[data-at="${String(ghost.at)}"]`);
      const box = target ? layoutBox(target, root) : null;
      if (!box) {
        element.style.visibility = "hidden";
        ghostPlaced.current.delete(ghost.key);
        continue;
      }
      // Updates arrive twice a second: glide over the same interval along a line, so the
      // caret moves steadily like the typist; a new line (or a relayout) is a jump.
      const previous = ghostPlaced.current.get(ghost.key);
      const glide =
        motion !== null && previous?.y === box.y && previous.at !== ghost.at && !snapNext.current;
      // The racer's effect on the characters they typed since the last update.
      const engine = effects.current;
      if (engine && look.rivalEffects && ghost.effect && previous && ghost.at > previous.at) {
        const from = Math.max(previous.at, ghost.at - RIVAL_EFFECTS_PER_STEP);
        for (let at = from; at < ghost.at; at++) {
          const typed = root.querySelector<HTMLElement>(`[data-at="${String(at)}"]`);
          if (typed?.dataset.state) {
            playRivalChar(engine, typed, ghost.effect, at, ghost.color, look, fxMode);
          }
        }
      }
      ghostPlaced.current.set(ghost.key, { y: box.y, at: ghost.at });
      element.style.transition = glide ? "transform 0.5s linear" : "none";
      element.style.visibility = "visible";
      element.style.transform = `translate(${String(rtl ? box.x + box.width : box.x)}px, ${String(box.y)}px)`;
      element.style.height = `${String(box.height)}px`;
    }
  });

  // Scroll so the current line is the second visible one (the first with only two lines).
  useLayoutEffect(() => {
    const element = inner.current;
    if (isCode || !element) return;
    const lineHeight = parseFloat(getComputedStyle(element).lineHeight);
    const word = currentWord.current;
    const top = word ? (layoutBox(word, element)?.y ?? 0) : scroll.current.offset;
    const offset = Math.max(0, top - (look.visibleLines > 2 ? lineHeight : 0));
    const windowMoved = scroll.current.start !== start;
    scroll.current.start = start;
    if (windowMoved) snapNext.current = true;
    if (offset === scroll.current.offset && !windowMoved) return;
    scroll.current.offset = offset;
    // A moved window replaces the words above, and a reflow moves every line: jump,
    // or the text would visibly slide.
    if (motion && !snapNext.current)
      gsap.to(element, { y: -offset, ...motion.line, overwrite: true });
    else gsap.set(element, { y: -offset, overwrite: true });
  }, [cursor.word, start, isCode, look, snapshot.words.length, motion, layoutVersion]);

  // The caret: one element that travels to the next character.
  useLayoutEffect(() => {
    const element = caret.current;
    const root = inner.current;
    const target = root?.querySelector<HTMLElement>("[data-caret]") ?? null;
    if (!element || !root) return;
    const char = target ? layoutBox(target, root) : null;
    if (!target || !char || caretStyle === "OFF" || status === "finished") {
      gsap.set(element, { autoAlpha: 0, overwrite: true });
      last.current.placed = false;
      return;
    }
    const fontPx = parseFloat(getComputedStyle(target).fontSize);
    const box = caretBox(caretStyle, char, fontPx, rtl, look.caretEffect === "thin");
    const glide = motion && smoothCaret && last.current.placed && !snapNext.current;
    snapNext.current = false;
    gsap.set(element, { autoAlpha: caretStyle === "BLOCK" ? 0.35 : 1 });
    if (glide) gsap.to(element, { ...box, ...motion.caret, overwrite: true });
    else gsap.set(element, { ...box, overwrite: true });
    last.current.placed = true;
  });

  // Keystroke feedback: a correct character pops, a mistake shakes the word.
  useLayoutEffect(() => {
    const previous = last.current;
    const target = inner.current?.querySelector<HTMLElement>("[data-caret]") ?? null;
    const errors = snapshot.live.errors;
    const typed = previous.target;
    const typedCorrectly =
      typed !== null &&
      typed !== target &&
      typed.isConnected &&
      typed.dataset.state === "correct" &&
      errors === previous.errors;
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
            // A second mistake restarts the shake instead of stacking a second one on it.
            overwrite: true,
          },
        );
      } else if (typedCorrectly && motion.pop && look.keystrokeEffect === "pop") {
        // Characters are inline; transforms need a box, so give it one for the pop.
        gsap.fromTo(
          typed,
          { display: "inline-block", y: motion.pop.y, scale: motion.pop.scale },
          {
            y: 0,
            scale: 1,
            duration: motion.pop.duration,
            ease: motion.pop.ease,
            clearProps: "display,transform",
            overwrite: true,
          },
        );
      }
    }
    // Typing effects queue for the next frame: nothing here waits on them.
    const engine = effects.current;
    if (engine && typedCorrectly && status !== "idle") {
      playTypedChar(typed, {
        engine,
        mode: fxMode,
        settings: look,
        index: typedCount.current++,
        toward: target,
      });
    }
    last.current = { ...last.current, target, errors };
  }, [snapshot, motion, status, fxMode, look]);

  const stateClass = (state: CharState) => {
    if (hideUntyped && (state === "untyped" || state === "missed")) return "text-transparent";
    return (display.blind ? BLIND_CLASS : STATE_CLASS)[state];
  };
  const blink = status === "idle" ? BLINK_SECONDS[look.caretBlink] : 0;

  return (
    <div className="relative">
      {/* data-status and data-current let end-to-end tests type word by word, like a person. */}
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
            // The effect paints on the caret and its pseudo-elements (globals.css); blinking
            // stays on this element's own animation, so the two never fight.
            data-fx={look.caretEffect}
            data-shape={caretStyle}
            data-still={motion ? undefined : ""}
            className={cx(
              "tl-caret pointer-events-none invisible absolute top-0 left-0 z-10",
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
              className="pointer-events-none invisible absolute top-0 left-0 w-[2px] rounded-full opacity-80"
              style={{
                background: ghost.color ?? "var(--tl-fg-subtle)",
                boxShadow: `0 0 6px ${ghost.color ?? "transparent"}`,
              }}
            >
              <span
                className="absolute top-full left-0 mt-px rounded-sm px-1 font-sans text-[10px] leading-tight font-medium whitespace-nowrap text-white"
                style={{ background: ghost.color ?? "var(--tl-fg-muted)" }}
              >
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
      {fxMode !== "off" && (
        // Effects may fly past the text's edges: the canvas reaches beyond them.
        <canvas
          ref={canvas}
          aria-hidden="true"
          className="pointer-events-none absolute -inset-12 z-20 h-[calc(100%+6rem)] w-[calc(100%+6rem)]"
        />
      )}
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
