export interface GlideBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A caret on its way: where it was and how fast it went at time `at` (ms), and its spring. */
export interface GlideState {
  at: number;
  x: number;
  /** Speed, px per ms. */
  v: number;
  target: number;
  /** How firmly the spring pulls, per ms: higher arrives sooner. */
  pull: number;
}

/**
 * Where a caret is at `time`: a critically damped spring, the quickest approach that never
 * swings past its target.
 */
export function glideAt(state: GlideState, time: number): { x: number; v: number } {
  const elapsed = Math.max(0, time - state.at);
  const distance = state.x - state.target;
  const slope = state.v + state.pull * distance;
  const fade = Math.exp(-state.pull * elapsed);
  const x = state.target + (distance + slope * elapsed) * fade;
  // Slowing down for a softer spring could carry it a hair past the target: never show that.
  if (distance !== 0 && (x - state.target) * distance < 0) return { x: state.target, v: 0 };
  return { x, v: (slope - state.pull * (distance + slope * elapsed)) * fade };
}

/**
 * The pull, per ms. One steady pull for ordinary typing, whose gaps between keys vary by half
 * from one to the next: a pull that follows them makes the caret lurch.
 */
const PULL = 0.028;
const PULL_MAX = 0.045;
/** Pull × time between keys that keeps up with very fast typing (from about 115 wpm). */
const KEEP_UP = 2.9;

/** The spring for a typing rhythm (average ms between keys). */
export function pullFor(intervalMs: number): number {
  return Math.min(PULL_MAX, Math.max(PULL, KEEP_UP / Math.max(1, intervalMs)));
}

/** The rhythm assumed until the player shows theirs (about 80 wpm). */
const START_INTERVAL_MS = 150;
/** A longer gap than this is a pause, not the typing rhythm. */
const PAUSE_MS = 600;
/** Time between the points the path is drawn through. */
const STEP_MS = 8;
/** The longest a frame lasts: browsers saving battery draw 30 a second. */
const FRAME_MS = 34;

/**
 * Moves the caret along the line as one flowing motion. Each keystroke only moves the target:
 * the caret carries on from where it is, at the speed it has, so it never stops and starts
 * between letters or at a space. Only sustained very fast typing firms the glide up, so the
 * caret never falls far behind.
 *
 * The path is worked out once per keystroke and handed to the browser as an animation of the
 * transform, which the compositor runs: nothing runs on the page between keystrokes, so the
 * browser can draw each keystroke in the very next frame.
 */
export class CaretGlide {
  private target: GlideBox = { x: 0, y: 0, width: 0, height: 0 };
  private state: GlideState | null = null;
  private animation: Animation | null = null;
  private lastKey = -Infinity;
  private interval = START_INTERVAL_MS;
  /** The size last written: a size that didn't change isn't written (no layout for it). */
  private written = { width: -1, height: -1 };

  constructor(private readonly element: HTMLElement) {}

  /** Where the caret is headed (or stands). */
  get position(): GlideBox {
    return { ...this.target };
  }

  /** Something else moved the caret (to `box`): the next write rewrites everything. */
  forget(box: GlideBox): void {
    this.halt();
    this.target = { ...box };
    this.written = { width: -1, height: -1 };
  }

  /** Glide on to a box on the same line. */
  to(box: GlideBox): void {
    // The same place again (the page rendered once more): the glide under way goes on.
    if (Math.abs(box.x - this.target.x) < 0.01 && Math.abs(box.y - this.target.y) < 0.01) {
      this.write(box);
      return;
    }
    if (typeof this.element.animate !== "function") {
      this.write(box);
      return;
    }
    const now = performance.now();
    const gap = now - this.lastKey;
    this.lastKey = now;
    if (gap < PAUSE_MS) this.interval += (gap - this.interval) * 0.1;

    // On the animations' own clock, so the new path starts exactly where the old one is. It
    // can lag behind when nothing has been drawn for a while.
    const frame = Number(document.timeline.currentTime ?? now);
    const at = Math.max(frame, now - FRAME_MS);
    const from = this.state ? glideAt(this.state, at) : { x: this.target.x, v: 0 };
    const state: GlideState = {
      at,
      ...from,
      target: box.x,
      pull: pullFor(this.interval),
    };

    const frames: Keyframe[] = [];
    // Within a fiftieth of a pixel or so of a character's width by then.
    const steps = Math.ceil(8 / state.pull / STEP_MS);
    for (let step = 0; step < steps; step++) {
      frames.push({ transform: at2d(glideAt(state, at + step * STEP_MS).x, box.y) });
    }
    frames.push({ transform: at2d(box.x, box.y) });

    const previous = this.animation;
    // Its resting place is the target: when the animation ends nothing changes.
    this.write(box);
    this.animation = this.element.animate(frames, {
      duration: steps * STEP_MS,
      // A frame drawn for a time just before the start shows the path's first point; without
      // this it would show the resting place: a jump ahead and back.
      fill: "backwards",
    });
    this.animation.startTime = at;
    previous?.cancel();
    this.state = state;
  }

  /** Place at a box at once (a new line, a relayout, the first placement). */
  jump(box: GlideBox): void {
    this.halt();
    this.write(box);
  }

  /** Stop where it is now (mid-glide too). */
  stop(): void {
    if (!this.state) return;
    const { x } = glideAt(this.state, performance.now());
    this.halt();
    this.element.style.transform = at2d(x, this.target.y);
  }

  private halt() {
    this.animation?.cancel();
    this.animation = null;
    this.state = null;
  }

  private write(box: GlideBox): void {
    this.target = { ...box };
    this.element.style.transform = at2d(box.x, box.y);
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

const at2d = (x: number, y: number) => `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`;
