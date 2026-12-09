import { gsap } from "gsap";

export interface GlideBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

type Axis = keyof GlideBox;
const AXES: readonly Axis[] = ["x", "y", "width", "height"];

/** How long the caret takes to reach a new character, in ms. */
export const CARET_GLIDE_MS = 100;

/**
 * Moves the caret to each new character in a straight line at an even speed, over a fixed
 * time, always starting from wherever it is. When keys come faster than the glide, each new
 * glide picks up from the caret's current spot, so it slides along the line at the typing
 * speed instead of stopping and starting (an eased tween would slow down at every letter).
 */
export class CaretGlide {
  private readonly current: GlideBox = { x: 0, y: 0, width: 0, height: 0 };
  private from: GlideBox = { x: 0, y: 0, width: 0, height: 0 };
  private target: GlideBox = { x: 0, y: 0, width: 0, height: 0 };
  private startedAt = 0;
  private durationMs = CARET_GLIDE_MS;
  private running = false;
  private readonly setX: (value: number) => void;
  private readonly setY: (value: number) => void;

  constructor(private readonly element: HTMLElement) {
    this.setX = gsap.quickSetter(element, "x", "px") as (value: number) => void;
    this.setY = gsap.quickSetter(element, "y", "px") as (value: number) => void;
  }

  /** Glide to a box over `durationMs` (default: the standard glide). */
  to(box: GlideBox, durationMs = CARET_GLIDE_MS): void {
    this.from = { ...this.current };
    this.target = { ...box };
    this.startedAt = performance.now();
    this.durationMs = Math.max(1, durationMs);
    if (!this.running) {
      this.running = true;
      gsap.killTweensOf(this.element, "x,y,width,height");
      gsap.ticker.add(this.step);
    }
  }

  /** Place at a box at once (a new line, a relayout, the first placement). */
  jump(box: GlideBox): void {
    this.stop();
    Object.assign(this.current, box);
    Object.assign(this.target, box);
    this.write();
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;
    gsap.ticker.remove(this.step);
  }

  private readonly step = (): void => {
    const progress = Math.min(1, (performance.now() - this.startedAt) / this.durationMs);
    for (const axis of AXES) {
      this.current[axis] = this.from[axis] + (this.target[axis] - this.from[axis]) * progress;
    }
    this.write();
    if (progress >= 1) this.stop();
  };

  private write(): void {
    this.setX(this.current.x);
    this.setY(this.current.y);
    this.element.style.width = `${String(this.current.width)}px`;
    this.element.style.height = `${String(this.current.height)}px`;
  }
}
