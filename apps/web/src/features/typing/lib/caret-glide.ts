export interface GlideBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** How long the caret takes to reach a new character when typing slowly, in ms. */
export const CARET_GLIDE_MS = 90;
/** The shortest glide: still a slide, not a jump. */
const MIN_GLIDE_MS = 28;
/** Keys further apart than this are "slow": the full glide. */
const RHYTHM_WINDOW_MS = 220;

/**
 * The glide for a key that came `gap` ms after the last one: just under the gap, so the caret
 * reaches each letter before the next key lands and never trails fast typing.
 */
export function glideFor(gap: number, longest = CARET_GLIDE_MS): number {
  if (!Number.isFinite(gap) || gap >= RHYTHM_WINDOW_MS) return longest;
  return Math.max(MIN_GLIDE_MS, Math.min(longest, gap * 0.75));
}

/**
 * Moves the caret to each new character in a straight line at an even speed, over a fixed
 * time, always starting from wherever it is: a CSS transition on its transform, retargeted
 * by each keystroke. When keys come faster than the glide, each new glide picks up from the
 * caret's current spot, so it slides along the line at the typing speed instead of stopping
 * and starting.
 *
 * The transition runs on the compositor, like the fastest typing sites' carets: nothing runs
 * on the page between keystrokes, so the browser can draw each keystroke in the very next
 * frame (a script animating every frame held each one back by a frame or two).
 *
 * The glide follows the typing rhythm: at speed it is shorter than the time between keys,
 * so the caret is on the letter by the time the next one is typed instead of lagging behind.
 */
export class CaretGlide {
  private target: GlideBox = { x: 0, y: 0, width: 0, height: 0 };
  private gliding = "";
  /** The size last written: a size that didn't change isn't written (no layout for it). */
  private written = { width: -1, height: -1 };
  /** When the last glide started: the gap to the next one is the typing rhythm. */
  private lastGlide = -Infinity;

  constructor(private readonly element: HTMLElement) {}

  /** Where the caret is headed (or stands). */
  get position(): GlideBox {
    return { ...this.target };
  }

  /** Something else moved the caret (to `box`): the next write rewrites everything. */
  forget(box: GlideBox): void {
    this.target = { ...box };
    this.written = { width: -1, height: -1 };
  }

  /** Glide to a box, over `durationMs` or (by default) a time matched to the typing rhythm. */
  to(box: GlideBox, durationMs?: number): void {
    const now = performance.now();
    const ms = durationMs ?? glideFor(now - this.lastGlide);
    this.lastGlide = now;
    // Whole milliseconds in steps of 4: the transition string changes only when the rhythm
    // does, not on every key.
    const transition = `transform ${String(Math.max(1, Math.round(ms / 4) * 4))}ms linear`;
    if (this.gliding !== transition) {
      this.element.style.transition = transition;
      this.gliding = transition;
    }
    this.write(box);
  }

  /** Place at a box at once (a new line, a relayout, the first placement). */
  jump(box: GlideBox): void {
    this.lastGlide = -Infinity;
    this.halt();
    this.write(box);
    // Settle the jump before any glide starts from it.
    getComputedStyle(this.element).getPropertyValue("transform");
  }

  /** Stop where it is now (mid-glide too). */
  stop(): void {
    if (!this.gliding || this.gliding === "none") return;
    const now = getComputedStyle(this.element).transform;
    this.halt();
    if (now && now !== "none") this.element.style.transform = now;
  }

  private halt() {
    if (this.gliding !== "none") {
      this.element.style.transition = "none";
      this.gliding = "none";
    }
  }

  private write(box: GlideBox): void {
    this.target = { ...box };
    this.element.style.transform = `translate(${String(box.x)}px, ${String(box.y)}px)`;
    const width = Math.round(box.width * 100) / 100;
    const height = Math.round(box.height * 100) / 100;
    if (width !== this.written.width) {
      this.element.style.width = `${String(width)}px`;
      this.written.width = width;
    }
    if (height !== this.written.height) {
      this.element.style.height = `${String(height)}px`;
      this.written.height = height;
    }
  }
}
