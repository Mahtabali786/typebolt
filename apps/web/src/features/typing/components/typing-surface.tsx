"use client";

import {
  caretFxLevel,
  type CaretStyle,
  type CharState,
  type EngineSnapshot,
  type RaceEffect,
  type TestDisplay,
  type TypingDisplay,
} from "@typinglab/shared";
import { gsap } from "gsap";
import {
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useImperativeHandle,
  type CSSProperties,
  type ReactNode,
  type Ref,
  type RefObject,
} from "react";

import { cx } from "@/lib/cx";
import { useAppearanceStore } from "@/stores/appearance-store";

import { CaretGlide } from "../lib/caret-glide";
import { typingTextStyle } from "../lib/fonts";
import { useReducedMotion, type MotionPreset } from "../lib/motion";
import { animateCorrect, animateIncorrect, animateWord, errorFeedback } from "../lib/char-motion";
import { stepGlide, updateTarget, type GlideTrack } from "../lib/racer-glide";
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

/** A word's letters box: a committed word with a mistake gets a wavy underline. */
function lettersClass(isCode: boolean, committedWrong: boolean): string {
  return cx(
    "rounded-[0.2em]",
    !isCode && "inline-block",
    committedWrong &&
      "underline decoration-error/70 decoration-wavy decoration-1 underline-offset-[0.35em]",
  );
}

type WordView = EngineSnapshot["words"][number];
/** A word the fast path changes: its elements, and its view before and after the key. */
interface WordEdit {
  index: number;
  element: HTMLElement;
  letters: HTMLElement;
  separator: HTMLElement;
  before: WordView;
  after: WordView;
}

const BLINK_SECONDS = { off: 0, slow: 1.6, normal: 1.1, fast: 0.7 } as const;

/** Words rendered at once: enough for the visible lines plus room to scroll. */
// Words in the DOM at once: 20 behind the cursor, at least 40 ahead (more than the most lines
// shown). Fewer elements make every keystroke's style, layout and render cheaper.
const WINDOW = 100;
const WINDOW_STEP = 40;

export type SurfaceLook = Pick<
  TypingDisplay,
  | "font"
  | "fontSize"
  | "fontWeight"
  | "letterSpacing"
  | "wordSpacing"
  | "lineHeight"
  | "visibleLines"
  | "caretBlink"
  | "caretEffect"
  | "caretFx"
  | "caretFxAuto"
  | "celebrateIntensity"
  | "celebrateDuration"
  | "caretFxLevel"
  | "caretFxThresholds"
  | "caretFxIntensity"
  | "motion"
  | "typingEffects"
  | "typingEffect"
  | "typingEffectRandom"
  | "typingEffectSpeed"
  | "typingEffectIntensity"
  | "particleDensity"
  | "keystrokeEffect"
  | "reducedMotion"
  | "particleEffects"
  | "rivalEffects"
  | "correctAnimation"
  | "incorrectAnimation"
  | "wordAnimation"
  | "caretMotion"
  | "errorFeedback"
>;

/** The caret effect's layers (globals.css draws each effect's look on them). */
export function CaretFxLayers() {
  return (
    <>
      <i className="cfx cfx-1" />
      <i className="cfx cfx-2" />
      <i className="cfx cfx-3" />
      <i className="cfx cfx-4" />
      <i className="cfx cfx-5" />
      <i className="cfx cfx-6" />
    </>
  );
}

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
  /**
   * Typing effects on the characters (races only): drawing them cost every keystroke a
   * canvas repaint, too much for the typing test and exams.
   */
  effects?: boolean;
  /** The pace caret: a faint caret moving at this many WPM from the first keystroke. */
  paceWpm?: number | null | undefined;
  /** Receives the fast keystroke path (see `patch`), for a parent rendering off the keystroke. */
  fast?: Ref<FastText | null> | undefined;
}

/** Shows a keystroke on the page directly, if it can; false means "render it". */
export interface FastText {
  patch: (previous: EngineSnapshot, next: EngineSnapshot) => boolean;
  /**
   * Puts a fast-patched word back exactly as React last rendered it. Called before a render
   * the fast path didn't take: React updates only what changed between its own last render
   * and the new one, so a caret mark the fast path had moved stayed behind on an earlier
   * letter, and the caret, which follows the first mark, stuck there while typing went on.
   */
  revert: () => void;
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
  /** Their live speed: where a new caret's glide starts from. */
  wpm?: number | undefined;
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

/**
 * A character's box for the caret. A gap between words (or the mark at the very end) is an
 * inline-block whose box is the line's height, while letters are plain text whose box is
 * the font's: their centres differ by up to a pixel. So a gap takes its height and top from
 * a letter of its word, and the caret slides along the line at one steady height instead of
 * twitching (or, at a one-pixel difference, jumping) at every word end and every space.
 */
export function letterBox(target: HTMLElement, root: HTMLElement): CaretBox | null {
  const box = layoutBox(target, root);
  if (!box || target.dataset.state) return box;
  const letter = target.closest("[data-w]")?.querySelector<HTMLElement>("[data-state]");
  const line = letter ? layoutBox(letter, root) : null;
  // A letter on another line (a word broken across lines) doesn't say where this one is.
  if (!line || Math.abs(line.y + line.height / 2 - (box.y + box.height / 2)) > box.height / 2)
    return box;
  return { ...box, y: line.y, height: line.height };
}

/**
 * Shows the caret (or hides it, at 0). Plain styles, not GSAP: any GSAP call wakes its ticker,
 * which then runs on every frame for seconds. One per keystroke kept it running through the
 * whole test, with the page's styles worked out again each frame, in the way of the keys.
 */
function showCaret(element: HTMLElement, opacity: number) {
  const next = String(opacity);
  if (element.style.opacity !== next) element.style.opacity = next;
  const visibility = opacity > 0 ? "visible" : "hidden";
  if (element.style.visibility !== visibility) element.style.visibility = visibility;
}

/** The line scroll's eases as CSS, for the presets that have an equivalent. */
const SCROLL_EASE: Record<string, string> = {
  "power1.out": "cubic-bezier(0.25, 0.46, 0.45, 0.94)",
  "power2.out": "cubic-bezier(0.215, 0.61, 0.355, 1)",
  "power3.inOut": "cubic-bezier(0.77, 0, 0.175, 1)",
  "expo.inOut": "cubic-bezier(1, 0, 0, 1)",
  "sine.inOut": "cubic-bezier(0.445, 0.05, 0.55, 0.95)",
  "back.out(1.4)": "cubic-bezier(0.175, 0.885, 0.32, 1.22)",
  "steps(4)": "steps(4)",
};

/**
 * Moves the text to a line: a CSS transition, which runs without the page's help (see
 * `showCaret`). Springy eases with no CSS equivalent settle softly instead.
 */
function scrollText(
  element: HTMLElement,
  y: number,
  line: { duration: number; ease: string } | null,
) {
  element.style.transition = line
    ? `transform ${String(line.duration)}s ${SCROLL_EASE[line.ease] ?? "cubic-bezier(0.2, 1.1, 0.3, 1)"}`
    : "none";
  element.style.transform = `translate(0px, ${String(y)}px)`;
}

/** Two character boxes on the same line (less than half a line apart). */
function sameLine(a: CaretBox, b: CaretBox): boolean {
  return Math.abs(a.y - b.y) < Math.max(a.height, b.height) / 2;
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
  // A rounded line a tenth of the text size wide and a little taller than the letters.
  const bar = thin ? Math.max(1, fontPx * 0.05) : Math.max(2, fontPx * 0.1);
  const tall = fontPx * 1.2;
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
  fast,
  effects: effectsOn = false,
  paceWpm = null,
}: TypingSurfaceProps) {
  const inner = useRef<HTMLDivElement>(null);
  const caret = useRef<HTMLDivElement>(null);
  const glider = useRef<CaretGlide | null>(null);
  /** The caret's last top, to glide along a line and jump to a new one. */
  const caretLine = useRef(Number.NaN);
  const currentWord = useRef<HTMLSpanElement>(null);
  /** What React last rendered, and the word the fast path changed since (see `revert`). */
  const rendered = useRef(snapshot);
  const patchedWords = useRef(new Set<number>());
  useLayoutEffect(() => {
    rendered.current = snapshot;
    patchedWords.current.clear();
  });
  // One Map for the component's life (render-time cache of word elements; see below).
  const [wordElements] = useState(() => new Map<number, { deps: unknown[]; element: ReactNode }>());
  const scroll = useRef({ offset: 0, start: 0 });
  const surface = useRef<HTMLDivElement>(null);
  // Typing ambience (Settings → Appearance): the current line lit, a trail under what's
  // typed on it, and light around the page that follows the speed.
  const ambience = useAppearanceStore((state) => state.appearance.typingAmbience);
  const activeLine = useRef<HTMLDivElement>(null);
  const trail = useRef<HTMLDivElement>(null);
  const lineOn = ambience.includes("active-line");
  const trailOn = ambience.includes("progress-trail");
  const speedLightOn = ambience.includes("speed-lighting");
  const last = useRef<{
    target: HTMLElement | null;
    errors: number;
    placed: boolean;
    /** The word being typed and its element, to acknowledge it once it's done. */
    word: number;
    wordElement: HTMLElement | null;
  }>({
    target: null,
    errors: 0,
    placed: false,
    word: 0,
    wordElement: null,
  });
  const { cursor, status } = snapshot;
  const isCode = display.layout === "code";
  const rtl = display.direction === "rtl";
  // The caret's effect (Settings → Caret); none without a caret.
  const caretFx = caretStyle === "OFF" ? "none" : look.caretFx;

  // Typing effects, drawn on a canvas over the text (lib/typing-effects.ts). Never while
  // typing blind: an effect on correct characters would tell right from wrong.
  const canvas = useRef<HTMLCanvasElement>(null);
  const effects = useRef<EffectsEngine | null>(null);
  const typedCount = useRef(0);
  const reducedMotion = useReducedMotion();
  // Light mode: no particle effects (their canvas is the costliest thing a keystroke draws).
  const light = useAppearanceStore((state) => state.lowPower);
  const fxMode = !effectsOn || display.blind || light ? "off" : effectMode(look, reducedMotion);
  // "Particle effects" off: effects play without their particles.
  const fxSettings = useMemo(
    () => (look.particleEffects ? look : { ...look, particleDensity: 0 }),
    [look],
  );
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

  // Render a window of words that advances in steps, so long timed tests stay fast. It only
  // ever starts at the first word of a line: cutting mid-line would re-wrap every line after
  // it, and the whole text would visibly jump once (see the effect that advances it).
  const [windowStart, setWindowStart] = useState(0);
  // A new text (the caret back before the window): start from its beginning again.
  if (cursor.word < windowStart) setWindowStart(0);
  const start = isCode || cursor.word < windowStart ? 0 : windowStart;
  const words = isCode ? snapshot.words : snapshot.words.slice(start, start + WINDOW);

  // Where each word starts in typed characters (a word plus its separator), so another
  // racer's typed count maps to a character on screen.
  // Characters carry their position (`data-at`) when another caret needs to find them.
  const positioned = ghosts !== undefined || paceWpm !== null;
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
  /** Each racer's "behind" (↑) and "ahead" (↓) chips, for a caret outside the visible lines. */
  const tagRefs = useRef(new Map<string, HTMLSpanElement>());
  const edgeRefs = useRef(new Map<string, HTMLSpanElement>());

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

  // The pace caret: where someone typing at the personal-best speed would be now. Placed
  // every frame between two characters by the exact fraction of time elapsed, so it moves at
  // one steady speed through letters and spaces alike, never pausing or stepping. Its clock
  // starts with the test and is only re-synced after a real pause (the test was paused).
  const pace = useRef<HTMLDivElement>(null);
  const paceStart = useRef<number | null>(null);
  const paceRunning = paceWpm !== null && status === "running" && !display.blind;
  useEffect(() => {
    if (!paceRunning) {
      paceStart.current = null;
      return;
    }
    const synced = performance.now() - snapshot.elapsedMs;
    if (paceStart.current === null || Math.abs(paceStart.current - synced) > 250) {
      paceStart.current = synced;
    }
  }, [paceRunning, snapshot]);
  useEffect(() => {
    const element = pace.current;
    const root = inner.current;
    if (!element || !root || !paceRunning) return;
    const perChar = 60000 / (paceWpm * 5);
    const fontPx = parseFloat(getComputedStyle(root).fontSize) || 32;
    const boxAt = (at: number) => {
      const target = root.querySelector<HTMLElement>(`[data-at="${String(at)}"]`);
      return target ? letterBox(target, root) : null;
    };
    // One step per character: a linear CSS transition across that character, timed to end
    // as the next begins. The compositor runs the motion (nothing runs on the page each
    // frame, which would hold every keystroke back a frame); a new line is a jump.
    let timer = 0;
    let line: number | null = null;
    const written: { visible: boolean | null; width: number; height: number } = {
      visible: null,
      width: -1,
      height: -1,
    };
    const place = (box: { x: number; y: number; height: number }, glideMs: number) => {
      const shape = caretBox(
        "BAR",
        { x: box.x, y: box.y, width: 0, height: box.height },
        fontPx,
        false,
        false,
      );
      element.style.transition =
        glideMs > 0 ? `transform ${String(Math.round(glideMs))}ms linear` : "none";
      element.style.transform = `translate(${String(shape.x)}px, ${String(shape.y)}px)`;
      if (written.width !== shape.width) {
        element.style.width = `${String(shape.width)}px`;
        written.width = shape.width;
      }
      if (written.height !== shape.height) {
        element.style.height = `${String(shape.height)}px`;
        written.height = shape.height;
      }
    };
    const step = () => {
      const start = paceStart.current;
      if (start === null) {
        timer = window.setTimeout(step, 50);
        return;
      }
      const position = Math.max(0, (performance.now() - start) / perChar);
      const index = Math.floor(position);
      const fraction = position - index;
      const remaining = Math.max(1, (1 - fraction) * perChar);
      const from = boxAt(index);
      if (!from) {
        if (written.visible !== false) {
          element.style.visibility = "hidden";
          written.visible = false;
        }
        line = null;
        timer = window.setTimeout(step, remaining);
        return;
      }
      const to = boxAt(index + 1);
      // Along a line: to the next character. At a line's end: across the last one.
      const span = to && Math.abs(to.y - from.y) < from.height / 2 ? to.x - from.x : from.width;
      const at = (share: number) =>
        rtl ? from.x + from.width - span * share : from.x + span * share;
      if (line === null || Math.abs(line - from.y) >= from.height / 2) {
        // A new line (or the first step): stand where the pace is now, then glide on.
        place({ x: at(fraction), y: from.y, height: from.height }, 0);
        getComputedStyle(element).getPropertyValue("transform");
        line = from.y;
      }
      if (written.visible !== true) {
        element.style.visibility = "visible";
        written.visible = true;
      }
      place({ x: at(1), y: from.y, height: from.height }, remaining);
      timer = window.setTimeout(step, remaining);
    };
    step();
    return () => {
      window.clearTimeout(timer);
      element.style.transition = "none";
      element.style.visibility = "hidden";
    };
  }, [paceRunning, paceWpm, rtl]);

  // Racer cursors glide continuously (lib/racer-glide.ts): progress reports update each
  // racer's target, and every animation frame moves the caret on at their own speed,
  // between characters along a line. A caret is hidden while its character is outside the
  // rendered window.
  const glides = useRef(new Map<string, GlideTrack & { fxAt: number; ghost: GhostCursor }>());
  useEffect(() => {
    const now = performance.now();
    const seen = new Set<string>();
    for (const ghost of ghosts ?? []) {
      seen.add(ghost.key);
      const current = glides.current.get(ghost.key);
      const track = updateTarget(current, ghost.at, now, ghost.wpm);
      glides.current.set(ghost.key, {
        ...track,
        fxAt: current?.fxAt ?? Math.floor(track.shown),
        ghost,
      });
    }
    for (const key of [...glides.current.keys()]) {
      if (!seen.has(key)) glides.current.delete(key);
    }
  }, [ghosts]);
  const racing = (ghosts?.length ?? 0) > 0;
  useEffect(() => {
    if (!racing) return;
    let frame = 0;
    let last = performance.now();
    const heights = new Map<string, number>();
    const tick = (now: number) => {
      const seconds = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;
      const root = inner.current;
      if (root) {
        // Read every position first, then write: no layout thrashing between racers.
        const placed: {
          element: HTMLDivElement;
          key: string;
          box: CaretBox | null;
          x: number;
          tag: HTMLSpanElement | undefined;
          tagWidth: number;
          tagHeight: number;
        }[] = [];
        // Where the text is now, mid-scroll included: the names sit outside its clipping.
        const view = surface.current;
        const shiftX = isCode ? -(view?.scrollLeft ?? 0) : 0;
        const shiftY = isCode
          ? -(view?.scrollTop ?? 0)
          : new DOMMatrixReadOnly(getComputedStyle(root).transform).m42;
        const viewWidth = view?.clientWidth ?? 0;
        const viewHeight = view?.clientHeight ?? 0;
        for (const [key, entry] of glides.current) {
          const element = ghostRefs.current.get(key);
          if (!element) continue;
          const moved =
            motion === null
              ? { ...entry, shown: entry.target }
              : { ...entry, ...stepGlide(entry, now, seconds) };
          glides.current.set(key, moved);
          const index = Math.floor(moved.shown);
          const fraction = moved.shown - index;
          const here = root.querySelector<HTMLElement>(`[data-at="${String(index)}"]`);
          let box = here ? layoutBox(here, root) : null;
          // The space between words is its own box and sits a few pixels off the letters'
          // line: on a space, keep the line's height from the letter before it.
          if (box && here && here.dataset.state === undefined) {
            const before = root.querySelector<HTMLElement>(`[data-at="${String(index - 1)}"]`);
            const letter = before ? layoutBox(before, root) : null;
            if (letter && sameLine(letter, box)) {
              box = { ...box, y: letter.y, height: letter.height };
            }
          }
          let x = box ? (rtl ? box.x + box.width : box.x) : 0;
          if (box && fraction > 0) {
            const nextElement = root.querySelector<HTMLElement>(`[data-at="${String(index + 1)}"]`);
            const next = nextElement ? layoutBox(nextElement, root) : null;
            // Along a line only: the next line is reached by moving onto its first character.
            if (next && sameLine(next, box)) {
              x += ((rtl ? next.x + next.width : next.x) - x) * fraction;
            }
          }
          // The racer's effect on characters their caret has just passed.
          const engine = effects.current;
          const { ghost } = moved;
          if (engine && look.rivalEffects && ghost.effect && index > moved.fxAt) {
            for (let at = Math.max(moved.fxAt, index - RIVAL_EFFECTS_PER_STEP); at < index; at++) {
              const typed = root.querySelector<HTMLElement>(`[data-at="${String(at)}"]`);
              if (typed?.dataset.state) {
                playRivalChar(engine, typed, ghost.effect, at, ghost.color, fxSettings, fxMode);
              }
            }
          }
          if (index > moved.fxAt) glides.current.set(key, { ...moved, fxAt: index });
          const tag = tagRefs.current.get(key);
          placed.push({
            element,
            key,
            box,
            x,
            tag,
            tagWidth: tag?.offsetWidth ?? 0,
            tagHeight: tag?.offsetHeight ?? 0,
          });
        }
        // Where each caret is against the visible lines: above them (behind, on a line
        // already scrolled away), inside, or below them (ahead).
        const viewTop = scroll.current.offset;
        const viewBottom = viewTop + (surface.current?.clientHeight ?? 0);
        const firstAt = Number(root.querySelector<HTMLElement>("[data-at]")?.dataset.at ?? 0);
        for (const { key, box } of placed) {
          const index = Math.floor(glides.current.get(key)?.shown ?? 0);
          const side = box
            ? box.y + box.height / 2 < viewTop
              ? "up"
              : box.y + box.height / 2 > viewBottom
                ? "down"
                : null
            : index < firstAt
              ? "up"
              : "down";
          for (const edge of ["up", "down"] as const) {
            const chip = edgeRefs.current.get(`${key}:${edge}`);
            if (chip) chip.style.display = side === edge ? "" : "none";
          }
        }
        for (const { element, key, box, x, tag, tagWidth, tagHeight } of placed) {
          if (tag) {
            // The name sits right above its caret, inside the text's sides. Racers at the
            // same place overlap, names and carets alike, and part as one pulls ahead.
            const middle = box ? box.y + box.height / 2 + shiftY : -1;
            const inView = box !== null && middle >= 0 && middle <= viewHeight;
            tag.style.visibility = inView ? "visible" : "hidden";
            if (inView) {
              const left = Math.max(
                0,
                Math.min(viewWidth - tagWidth, x + shiftX - (rtl ? tagWidth - 2 : 0)),
              );
              const top = box.y + shiftY - tagHeight;
              tag.style.transform = `translate(${String(left)}px, ${String(top)}px)`;
            }
          }
          if (!box) {
            element.style.visibility = "hidden";
            continue;
          }
          element.style.visibility = "visible";
          element.style.transform = `translate(${String(x)}px, ${String(box.y)}px)`;
          if (heights.get(key) !== box.height) {
            heights.set(key, box.height);
            element.style.height = `${String(box.height)}px`;
          }
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [racing, motion, rtl, isCode, look.rivalEffects, fxSettings, fxMode]);

  // Advance the window once the caret is well past its start, to the first word of a line
  // at least 20 words back: the lines from there on keep their breaks, so nothing moves.
  useLayoutEffect(() => {
    if (isCode) return;
    if (cursor.word - start < 20 + WINDOW_STEP) return;
    const root = inner.current;
    if (!root) return;
    let lineTop = -Infinity;
    let best = start;
    for (const element of root.querySelectorAll<HTMLElement>("[data-w]")) {
      const index = Number(element.dataset.w);
      if (index > cursor.word - 20) break;
      if (element.offsetTop > lineTop + 1) {
        lineTop = element.offsetTop;
        best = index;
      }
    }
    if (best > start) setWindowStart(best);
  }, [cursor.word, start, isCode]);

  // Scroll so the current line is always the top one: finished lines go out of view, and
  // only the line being typed and the ones still to come are shown.
  useLayoutEffect(() => {
    const element = inner.current;
    if (isCode || !element) return;
    const lineHeight = parseFloat(getComputedStyle(element).lineHeight) || 1;
    const word = currentWord.current;
    const top = word ? (layoutBox(word, element)?.y ?? 0) : scroll.current.offset;
    // Whole lines: a word sits a little below the top of its line box.
    const offset = Math.max(0, Math.floor((top + lineHeight / 3) / lineHeight) * lineHeight);
    const windowMoved = scroll.current.start !== start;
    scroll.current.start = start;
    if (windowMoved) snapNext.current = true;
    if (offset === scroll.current.offset && !windowMoved) return;
    scroll.current.offset = offset;
    // A moved window replaces the words above, and a reflow moves every line: jump,
    // or the text would visibly slide.
    scrollText(element, -offset, motion && !snapNext.current ? motion.line : null);
  }, [cursor.word, start, isCode, look, snapshot.words.length, motion, layoutVersion]);

  // The lit line and the trail follow the caret's line; they never touch the text's layout.
  function placeAmbience(char: CaretBox, root: HTMLElement) {
    const line = activeLine.current;
    const under = trail.current;
    if (!line && !under) return;
    const lineHeight = parseFloat(getComputedStyle(root).lineHeight) || char.height * 1.6;
    const top = char.y + char.height / 2 - lineHeight / 2;
    const ease = motion ? { duration: motion.caret.duration * 1.5, ease: "power2.out" } : null;
    if (line) {
      const to = { y: top, height: lineHeight, autoAlpha: 1, overwrite: true };
      if (ease) gsap.to(line, { ...to, ...ease });
      else gsap.set(line, to);
    }
    if (under) {
      // From the line's start to the caret (the right edge for right-to-left text).
      const width = root.offsetWidth;
      const left = rtl ? char.x + char.width : 0;
      const length = rtl ? width - left : char.x;
      const to = {
        x: left,
        y: char.y + char.height + 2,
        width: Math.max(0, length),
        autoAlpha: 1,
        overwrite: true,
      };
      if (ease) gsap.to(under, { ...to, ...ease });
      else gsap.set(under, to);
    }
  }

  // The caret: one element that travels to the next character. Placed after each render,
  // and straight after a fast keystroke (below), which doesn't wait for one.
  const placeCaret = (wordIndex?: number) => {
    const element = caret.current;
    const root = inner.current;
    // The current word's own mark first: a stale one elsewhere must never hold the caret.
    const at = typeof wordIndex === "number" ? wordIndex : cursor.word;
    const target =
      root?.querySelector<HTMLElement>(`[data-w="${String(at)}"] [data-caret]`) ??
      root?.querySelector<HTMLElement>("[data-caret]") ??
      null;
    if (!element || !root) return;
    const char = target ? letterBox(target, root) : null;
    if (!target || !char || caretStyle === "OFF" || status === "finished") {
      glider.current?.stop();
      showCaret(element, 0);
      last.current.placed = false;
      return;
    }
    const fontPx = parseFloat(getComputedStyle(target).fontSize);
    const box = caretBox(caretStyle, char, fontPx, rtl, look.caretEffect === "thin");
    placeAmbience(char, root);
    // Blink and static caret animations jump; smooth and pulse glide.
    const caretGlides = look.caretMotion === "smooth" || look.caretMotion === "pulse";
    const glide = motion && smoothCaret && caretGlides && last.current.placed && !snapNext.current;
    snapNext.current = false;
    showCaret(element, caretStyle === "BLOCK" ? 0.35 : 1);
    // Along a line the caret springs and keeps its speed from key to key, so fast typing
    // flows; a new line is a jump. Stepped (retro) presets keep their pixel-like tween.
    glider.current ??= new CaretGlide(element);
    // Half a line apart or more is a new line; anything less is the same line (sub-pixel
    // rounding must never turn a glide into a jump).
    const sameLine = Math.abs(caretLine.current - box.y) < char.height / 2;
    caretLine.current = box.y;
    if (glide && motion.caret.ease.startsWith("steps")) {
      glider.current.stop();
      const from = glider.current.position;
      gsap.set(element, { x: from.x, y: from.y });
      gsap.to(element, { ...box, ...motion.caret, overwrite: true });
      glider.current.forget(box);
    } else if (glide && sameLine) glider.current.to(box);
    else glider.current.jump(box);
    last.current.placed = true;
  };
  useLayoutEffect(() => {
    placeCaret();
  });

  // The fast path (like a plain DOM typing test): a keystroke that only changes letters of
  // the current word, finishes it, or moves on to the next word on the same line (Space)
  // recolours the letters and moves the caret right here, so the browser paints it in the
  // very next frame; React renders the same state just after (TestText). Anything else (a
  // new line, new words loaded, backspace into an earlier word) returns false and renders
  // as usual. Every element touched is noted, so `revert` can put back what React rendered.
  const wordParts = (index: number) => {
    const root = inner.current;
    const element = root?.querySelector<HTMLElement>(`[data-w="${String(index)}"]`);
    if (!element) return null;
    const letters = element.firstElementChild;
    if (!(letters instanceof HTMLElement)) return null;
    const after = letters.nextElementSibling;
    // A space is one box; a line-break marker sits in a wrapper (see Separator).
    const separator =
      after instanceof HTMLElement
        ? after.firstElementChild instanceof HTMLElement && !after.hasAttribute("data-caret")
          ? after.firstElementChild
          : after
        : null;
    return { element, letters, separator };
  };
  const patch = (previous: EngineSnapshot, next: EngineSnapshot): boolean => {
    if (isCode || display.reverse || display.blind || hideUntyped || composition) return false;
    if (next.status !== "running" || previous.status !== "running") return false;
    // Words loaded onto the end are fine (React draws them just after, far below the caret);
    // anything else changing the list isn't.
    if (next.words.length < previous.words.length) return false;
    const from = previous.cursor.word;
    const to = next.cursor.word;
    // The same word, or one step on to the next (a space).
    if (to !== from && to !== from + 1) return false;
    // The last word has no gap after it (and ends the test): React draws it.
    const last = previous.words.length - 1;
    if (to >= last || from >= last) return false;
    // The next word must be drawn already (the window moves just after, in React's render).
    if (to >= start + WINDOW) return false;
    // When words were added, the old last word gains its gap: it's far ahead, so React
    // redraws it just after, with the new ones.
    const settled =
      next.words.length > previous.words.length ? previous.words.length - 1 : previous.words.length;
    for (let at = 0; at < settled; at++) {
      if (at !== from && at !== to && previous.words[at] !== next.words[at]) return false;
    }
    const changed = to === from ? [to] : [from, to];
    const edits: WordEdit[] = [];
    for (const index of changed) {
      const part = wordParts(index);
      const before = previous.words[index];
      const after = next.words[index];
      if (!part?.separator || !before || !after) return false;
      // Extra letters add elements: React draws those.
      const length = after.chars.length;
      if (before.chars.length !== length || part.letters.children.length !== length) return false;
      if (index === to && after.committed) return false;
      edits.push({
        index,
        element: part.element,
        letters: part.letters,
        separator: part.separator,
        before,
        after,
      });
    }
    // A space onto a new line scrolls the text: React's layout effects do that.
    const [first, second] = edits;
    if (first && second && Math.abs(second.element.offsetTop - first.element.offsetTop) > 1)
      return false;

    for (const { index, letters, separator, before, after } of edits) {
      for (let at = 0; at < after.chars.length; at++) {
        const state = after.chars[at]?.state;
        const span = letters.children[at];
        if (!state || state === before.chars[at]?.state || !(span instanceof HTMLElement)) continue;
        span.dataset.state = state;
        span.className = STATE_CLASS[state];
      }
      if (after.committed !== before.committed || after.correct !== before.correct)
        letters.className = lettersClass(isCode, after.committed && !after.correct);
      letters.toggleAttribute("data-current", index === to);
      // The caret mark: on a letter, or on the separator once the word is typed out.
      const caretAt = index === to ? next.cursor.char : -1;
      for (let at = 0; at < letters.children.length; at++)
        letters.children[at]?.toggleAttribute("data-caret", at === caretAt);
      separator.toggleAttribute("data-caret", caretAt >= after.chars.length);
      patchedWords.current.add(index);
    }
    placeCaret(to);
    return true;
  };
  const revert = () => {
    const shown = rendered.current;
    const caretWord = shown.status === "finished" ? -1 : shown.cursor.word;
    for (const index of patchedWords.current) {
      const part = wordParts(index);
      const word = shown.words[index];
      if (!part || part.letters.children.length !== word?.chars.length) continue;
      const caretAt = index === caretWord ? shown.cursor.char : -1;
      word.chars.forEach((char, at) => {
        const span = part.letters.children[at] as HTMLElement;
        span.dataset.state = char.state;
        span.className = STATE_CLASS[char.state];
        span.toggleAttribute("data-caret", at === caretAt);
      });
      part.letters.className = lettersClass(
        isCode,
        word.committed && !word.correct && !display.blind,
      );
      part.letters.toggleAttribute("data-current", index === caretWord);
      part.separator?.toggleAttribute("data-caret", caretAt >= word.chars.length);
    }
    patchedWords.current.clear();
  };
  useImperativeHandle(fast, () => ({ patch, revert }));
  useEffect(
    () => () => {
      glider.current?.stop();
    },
    [],
  );

  // The caret effect's level, from the speed of the last few seconds (so it answers to how
  // fast you're typing now, not the test's average) through the player's thresholds, or the
  // level they fixed. Set on the caret directly: no render for it.
  const speedSamples = useRef<{ ms: number; chars: number }[]>([]);
  useEffect(() => {
    const element = caret.current;
    if (!element || caretFx === "none") return;
    let level: number;
    if (!look.caretFxAuto) level = look.caretFxLevel;
    else if (status !== "running") {
      speedSamples.current = [];
      level = 1;
    } else {
      const chars = (wordStarts[cursor.word] ?? 0) + cursor.char;
      const samples = speedSamples.current;
      samples.push({ ms: snapshot.elapsedMs, chars });
      while (samples.length > 2 && snapshot.elapsedMs - (samples[0]?.ms ?? 0) > 4000) {
        samples.shift();
      }
      const first = samples[0];
      const span = first ? snapshot.elapsedMs - first.ms : 0;
      // Under a second of samples: the test's own speed, capped while it settles.
      const wpm =
        first && span >= 1000
          ? (chars - first.chars) / 5 / (span / 60000)
          : Math.min(snapshot.live.wpm, look.caretFxThresholds[1] - 1);
      level = caretFxLevel(wpm, look.caretFxThresholds);
    }
    const next = String(level);
    if (element.dataset.level !== next) element.dataset.level = next;
  }, [
    snapshot,
    status,
    caretFx,
    look.caretFxAuto,
    look.caretFxLevel,
    look.caretFxThresholds,
    wordStarts,
    cursor.word,
    cursor.char,
  ]);

  // Speed-reactive light: the live speed, as a 0–1 variable the page's light reads.
  useEffect(() => {
    if (!speedLightOn) return;
    const level = status === "running" ? Math.min(1, snapshot.live.wpm / 120) : 0;
    document.documentElement.style.setProperty("--fx-speed-light", level.toFixed(2));
  }, [speedLightOn, status, snapshot.live.wpm]);
  useEffect(
    () => () => {
      document.documentElement.style.setProperty("--fx-speed-light", "0");
    },
    [],
  );

  // Keystroke feedback (Settings → Motion): how a correct character lands, how a mistake
  // reacts, and a finished word. Typing effects (Settings → Effects) queue for the next
  // frame: nothing here waits on them.
  useLayoutEffect(() => {
    const previous = last.current;
    const target =
      inner.current?.querySelector<HTMLElement>(`[data-w="${String(cursor.word)}"] [data-caret]`) ??
      inner.current?.querySelector<HTMLElement>("[data-caret]") ??
      null;
    const errors = snapshot.live.errors;
    const typed = previous.target;
    const typedCorrectly =
      typed !== null &&
      typed !== target &&
      typed.isConnected &&
      typed.dataset.state === "correct" &&
      errors === previous.errors;
    const engine = effects.current;
    if (motion && status !== "idle" && !display.blind) {
      const em = parseFloat(getComputedStyle(inner.current ?? document.body).fontSize) || 24;
      if (errors > previous.errors) {
        // The mistyped character: where the caret was, or an extra one just before it.
        const before = target?.previousElementSibling;
        const wrong =
          typed?.isConnected && typed.dataset.state === "incorrect"
            ? typed
            : before instanceof HTMLElement && before.dataset.state
              ? before
              : null;
        if (wrong) animateIncorrect(wrong, look.incorrectAnimation, motion, em);
        errorFeedback(look.errorFeedback, currentWord.current, surface.current, motion);
      } else if (typedCorrectly) {
        animateCorrect(typed, look.correctAnimation, motion, {
          em,
          effectsFade: engine !== null && fxMode === "full",
        });
      }
      // A word finished without mistakes, as the next one starts (not in code: its words
      // are inline and can't be moved as one).
      const finished = snapshot.words[previous.word];
      if (
        !isCode &&
        cursor.word === previous.word + 1 &&
        finished?.committed &&
        finished.correct &&
        previous.wordElement?.isConnected
      ) {
        animateWord(previous.wordElement, look.wordAnimation, motion, em);
      }
    }
    if (engine && typedCorrectly && status !== "idle") {
      playTypedChar(typed, {
        engine,
        mode: fxMode,
        settings: fxSettings,
        index: typedCount.current++,
        toward: target,
      });
    }
    last.current = {
      ...last.current,
      target,
      errors,
      word: cursor.word,
      wordElement: currentWord.current,
    };
  }, [snapshot, motion, status, fxMode, look, fxSettings, cursor.word, isCode, display.blind]);

  // The caret while waiting: it blinks (smooth and blink), pulses, or stays still.
  const blink =
    status !== "idle" || look.caretMotion === "static" || look.caretMotion === "pulse"
      ? 0
      : BLINK_SECONDS[
          look.caretMotion === "blink" && look.caretBlink === "off" ? "normal" : look.caretBlink
        ];
  const caretAnimation =
    look.caretMotion === "pulse" && motion
      ? "tl-caret-pulse 1.6s ease-in-out infinite"
      : blink > 0
        ? `tl-caret-blink ${String(blink)}s step-end infinite`
        : undefined;

  // The words, rebuilt only when what's typed changes (clock ticks keep `words` and `cursor`).
  // Each word is memoised: a keystroke re-renders the word being typed (and the one the
  // caret left), not every word on screen. Unchanged words keep their objects between
  // snapshots (typing-session), so the comparison is by identity.
  // A keystroke changes one or two words: the others reuse their element from the last
  // render, so React skips them without even comparing props.
  const cache = wordElements;
  const wordNodes = words.map((word, offset) => {
    const index = start + offset;
    const isCurrent = index === cursor.word && status !== "finished";
    const deps = [
      word,
      isCurrent,
      isCurrent ? cursor.char : -1,
      index === snapshot.words.length - 1,
      isCurrent ? (composition ?? "") : "",
      hideUntyped,
      positioned ? (wordStarts[index] ?? 0) : null,
      isCode,
      display.reverse,
      display.blind,
      display.layout,
    ];
    const cached = cache.get(index);
    if (cached?.deps.every((value, at) => value === deps[at])) return cached.element;
    const element = (
      <Word
        key={index}
        index={index}
        word={word}
        current={isCurrent}
        currentRef={currentWord}
        caretChar={isCurrent ? cursor.char : -1}
        isLast={index === snapshot.words.length - 1}
        composition={isCurrent ? (composition ?? "") : ""}
        hideUntyped={hideUntyped}
        wordStart={positioned ? (wordStarts[index] ?? 0) : null}
        isCode={isCode}
        reverse={display.reverse}
        blind={display.blind}
        layout={display.layout}
      />
    );
    cache.set(index, { deps, element });
    return element;
  });
  if (cache.size > WINDOW * 2) {
    for (const index of cache.keys())
      if (index < start || index >= start + WINDOW) cache.delete(index);
  }

  return (
    <div className="relative">
      {/* data-status and data-current let end-to-end tests type word by word, like a person. */}
      <div
        ref={surface}
        data-testid="typing-surface"
        data-status={status}
        dir={display.direction}
        lang={display.lang ?? (rtl ? "ur" : undefined)}
        // Code scrolls: keyboard users must be able to reach it to scroll it (WCAG 2.1.1).
        {...(isCode && { tabIndex: 0, role: "region", "aria-label": "Code to type" })}
        className={cx(
          // Layout contained: a new word or line relays out the text, not the whole page.
          "relative rounded-lg [contain:layout_style] select-none",
          // Lines above and below the window are clipped; the sides aren't, so a caret (and
          // its effect) at the very start or end of a line is never cut off.
          isCode ? "max-h-[60vh] overflow-y-auto" : "overflow-x-visible overflow-y-clip",
        )}
        style={{
          // Code keeps its columns: a proportional font choice falls back to monospace there.
          ...typingTextStyle(look, isCode),
          // Never wider than the screen allows on phones, nor taller than a short screen
          // allows (the text stays at eye level on a laptop).
          fontSize: `clamp(15px, min(5.2vw, 4.4vh), ${String(look.fontSize)}px)`,
          // The gap between words is a box, not a space character (see Separator), so the
          // word spacing setting widens that box; CSS word-spacing never reaches it.
          ...({ "--tl-word-gap": `${String(look.wordSpacing)}em` } as CSSProperties),
          // One glyph per typed character: a ligature (fi, ==, ->) would merge two letters
          // into one shape, and the caret and colours would split it.
          fontVariantLigatures: "none",
          lineHeight: look.lineHeight,
          ...(!isCode && { height: `${String(look.visibleLines * look.lineHeight)}em` }),
        }}
      >
        <div
          ref={inner}
          // Its own stacking context: the lit line can sit behind the text.
          className={cx("relative isolate", isCode ? "whitespace-pre [tab-size:4]" : "break-words")}
        >
          {lineOn && !isCode && status !== "finished" && (
            <div
              ref={activeLine}
              aria-hidden="true"
              className="tl-active-line invisible will-change-transform"
            />
          )}
          {trailOn && !isCode && status !== "finished" && (
            <div
              ref={trail}
              aria-hidden="true"
              className="tl-progress-trail invisible will-change-transform"
            />
          )}
          <div
            ref={caret}
            aria-hidden="true"
            // The effect paints on the caret and its pseudo-elements (globals.css); blinking
            // stays on this element's own animation, so the two never fight.
            data-fx={look.caretEffect === "thin" ? "thin" : undefined}
            data-cfx={caretFx === "none" ? undefined : caretFx}
            data-shape={caretStyle}
            data-still={motion ? undefined : ""}
            className={cx(
              "tl-caret pointer-events-none invisible absolute top-0 left-0 z-10",
              caretStyle === "UNDERLINE" || caretStyle === "BAR"
                ? "rounded-full"
                : "rounded-[0.15em]",
            )}
            style={
              {
                ...(caretAnimation && { animation: caretAnimation }),
                "--k": String(look.caretFxIntensity / 100),
              } as CSSProperties
            }
          >
            {caretFx !== "none" && <CaretFxLayers />}
          </div>
          {paceWpm !== null && (
            <div
              ref={pace}
              aria-hidden="true"
              title={`Personal best pace: ${String(Math.round(paceWpm))} wpm`}
              className="pointer-events-none invisible absolute top-0 left-0 rounded-full bg-fg-subtle opacity-60 will-change-transform"
            />
          )}
          {ghosts?.map((ghost) => (
            <div
              key={ghost.key}
              ref={(element) => {
                if (element) ghostRefs.current.set(ghost.key, element);
                else ghostRefs.current.delete(ghost.key);
              }}
              aria-hidden="true"
              data-racer-caret=""
              // Light: other racers' carets are a hint beside the text, never on par with yours.
              className="pointer-events-none invisible absolute top-0 left-0 w-[2px] rounded-full opacity-40"
              style={{ background: ghost.color ?? "var(--tl-fg-subtle)" }}
            />
          ))}
          {wordNodes}
        </div>
      </div>
      {ghosts && ghosts.length > 0 && (
        // The racers' names, above their carets: outside the text's box, which would clip
        // the ones on its first line.
        <div aria-hidden="true" dir="ltr" className="pointer-events-none absolute inset-0 z-10">
          {ghosts.map((ghost) => (
            <span
              key={ghost.key}
              ref={(element) => {
                if (element) tagRefs.current.set(ghost.key, element);
                else tagRefs.current.delete(ghost.key);
              }}
              data-racer-name=""
              className="invisible absolute top-0 left-0 max-w-32 truncate rounded-sm px-1 font-sans text-[10px] leading-tight font-medium text-white opacity-95"
              style={{ background: ghost.color ?? "var(--tl-fg-muted)" }}
            >
              {ghost.label}
            </span>
          ))}
        </div>
      )}
      {ghosts && ghosts.length > 0 && !isCode && (
        <>
          {(["up", "down"] as const).map((edge) => (
            <div
              key={edge}
              aria-hidden="true"
              className={cx(
                "pointer-events-none absolute end-0 z-10 flex gap-1",
                edge === "up" ? "-top-5" : "-bottom-5",
              )}
            >
              {ghosts.map((ghost) => (
                <span
                  key={ghost.key}
                  ref={(element) => {
                    const id = `${ghost.key}:${edge}`;
                    if (element) edgeRefs.current.set(id, element);
                    else edgeRefs.current.delete(id);
                  }}
                  title={edge === "up" ? `${ghost.label} is behind` : `${ghost.label} is ahead`}
                  className="rounded-full px-1.5 font-sans text-[10px] leading-4 font-medium whitespace-nowrap text-white opacity-60"
                  style={{ display: "none", background: ghost.color ?? "var(--tl-fg-muted)" }}
                >
                  {edge === "up" ? "↑" : "↓"} {ghost.label}
                </span>
              ))}
            </div>
          ))}
        </>
      )}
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

interface WordProps {
  /** The word's index in the whole text (`data-w`: where lines start, for the window). */
  index: number;
  word: EngineSnapshot["words"][number];
  current: boolean;
  currentRef: RefObject<HTMLSpanElement | null>;
  /** The caret's position in this word (typing order), or -1 when it's elsewhere. */
  caretChar: number;
  isLast: boolean;
  /** IME text being composed, on the current word only. */
  composition: string;
  /** The word's first typed-character index, when racer cursors need `data-at`. */
  wordStart: number | null;
  isCode: boolean;
  reverse: boolean;
  blind: boolean;
  /** Untyped characters are invisible (memory challenges). */
  hideUntyped: boolean;
  layout: TestDisplay["layout"];
}

const Word = memo(function Word({
  index,
  word,
  current,
  currentRef,
  caretChar,
  isLast,
  composition,
  wordStart,
  isCode,
  reverse,
  blind,
  hideUntyped,
  layout,
}: WordProps) {
  const stateClass = (state: CharState) => {
    if (hideUntyped && (state === "untyped" || state === "missed")) return "text-transparent";
    return (blind ? BLIND_CLASS : STATE_CLASS)[state];
  };
  const typingOrder = word.chars;
  const shown = reverse ? [...typingOrder].reverse() : typingOrder;
  const caretAt =
    caretChar >= 0 && caretChar < typingOrder.length
      ? reverse
        ? typingOrder.length - 1 - caretChar
        : caretChar
      : -1;
  const caretOnSeparator = current && caretChar >= typingOrder.length;
  const committedWrong = word.committed && !word.correct && !blind;
  const preview: ReactNode =
    composition && current ? <span className="text-fg-muted underline">{composition}</span> : null;

  // A word keeps the space after it: a line can't start with a space that didn't fit.
  return (
    // Not in code: it never wraps, and "nowrap" would swallow the indent at a line's start.
    <span
      data-w={index}
      className={!isCode && word.separator === " " ? "whitespace-nowrap" : undefined}
    >
      {isCode && word.indent && <span aria-hidden="true">{word.indent}</span>}
      <span
        ref={current ? currentRef : undefined}
        data-current={current ? "" : undefined}
        className={lettersClass(isCode, committedWrong)}
      >
        {shown.map((char, position) => (
          <span
            key={position}
            data-at={
              wordStart === null
                ? undefined
                : wordStart + (reverse ? typingOrder.length - 1 - position : position)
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
          at={wordStart === null ? undefined : wordStart + typingOrder.length}
          kind={word.separator}
          layout={layout}
          caret={caretOnSeparator}
          preview={caretOnSeparator ? preview : null}
        />
      )}
      {isLast && caretOnSeparator && <span data-caret="">{preview}&nbsp;</span>}
    </span>
  );
});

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
      <span className="me-[calc(0.6em+var(--tl-word-gap,0em))]">{mark}</span>
    );
  }
  // One monospace space wide (0.6em), plus the word spacing setting: the same width whether
  // or not the caret is on it, so words never shift as you type. The zero-width space gives
  // the box a line's height and the letters' baseline (a lone space collapsed to nothing, so
  // a caret on it vanished).
  return (
    <span {...at} className="inline-block min-w-[calc(0.6em+var(--tl-word-gap,0em))]">
      {preview}
      {"\u200B"}
    </span>
  );
}
