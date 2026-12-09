import { gsap } from "gsap";

export interface GlideBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

type Axis = keyof GlideBox;
const AXES: readonly Axis[] = ["x", "y", "width", "height"];

/**
 * Moves an element toward a target box with a critically damped spring that keeps its
 * velocity when the target changes. A tween restarts from rest on every keystroke, so fast
 * typing reads as a series of stops; the spring carries its speed into the next character,
 * and the caret flows along the line instead.
 */
export class CaretGlide {
  private readonly current: GlideBox = { x: 0, y: 0, width: 0, height: 0 };
  private readonly velocity: GlideBox = { x: 0, y: 0, width: 0, height: 0 };
  private target: GlideBox = { x: 0, y: 0, width: 0, height: 0 };
  private smoothTime = 0.07;
  private running = false;
  private readonly setX: (value: number) => void;
  private readonly setY: (value: number) => void;

  constructor(private readonly element: HTMLElement) {
    this.setX = gsap.quickSetter(element, "x", "px") as (value: number) => void;
    this.setY = gsap.quickSetter(element, "y", "px") as (value: number) => void;
  }

  /** Glide toward a box; `duration` is the preset's caret time, roughly the settle time. */
  to(box: GlideBox, duration: number): void {
    this.target = { ...box };
    // Tight enough that the caret never trails the typing; the carried speed keeps it fluid.
    this.smoothTime = Math.min(0.08, Math.max(0.02, duration * 0.26));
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
    for (const axis of AXES) this.velocity[axis] = 0;
    this.write();
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;
    gsap.ticker.remove(this.step);
  }

  private readonly step = (_time: number, deltaMs: number): void => {
    // A long frame (tab in the background) shouldn't fling the caret.
    const dt = Math.min(deltaMs, 64) / 1000;
    const omega = 2 / this.smoothTime;
    const k = omega * dt;
    const decay = 1 / (1 + k + 0.48 * k * k + 0.235 * k * k * k);
    let settled = true;
    for (const axis of AXES) {
      const change = this.current[axis] - this.target[axis];
      const temp = (this.velocity[axis] + omega * change) * dt;
      this.velocity[axis] = (this.velocity[axis] - omega * temp) * decay;
      this.current[axis] = this.target[axis] + (change + temp) * decay;
      if (Math.abs(this.current[axis] - this.target[axis]) > 0.25) settled = false;
      else if (Math.abs(this.velocity[axis]) > 4) settled = false;
    }
    if (settled) {
      Object.assign(this.current, this.target);
      for (const axis of AXES) this.velocity[axis] = 0;
      this.stop();
    }
    this.write();
  };

  private write(): void {
    this.setX(this.current.x);
    this.setY(this.current.y);
    this.element.style.width = `${String(this.current.width)}px`;
    this.element.style.height = `${String(this.current.height)}px`;
  }
}
