import type { CelebrationIntensity } from "@typinglab/shared";

import { paletteFor, type AccentPalette } from "@/lib/accent-palette";

/**
 * Milestone and record celebrations: particle bursts drawn on one canvas that sits over the
 * typing area (or a result figure), never the whole page. A canvas keeps each frame to a
 * few hundred small draws on one layer; the loop runs only while something is playing.
 */

/** Everything that can be played: the milestone effects, plus the special achievements. */
/** What plays: a new personal speed or accuracy record (Settings → Celebrations). */
export type CelebrationKind = "record-wpm" | "record-accuracy";

export interface CelebrationOptions {
  intensity: CelebrationIntensity;
  /** How long the celebration lasts (its longest particles), in milliseconds. */
  durationMs: number;
}

type Shape = "glow" | "dot" | "rect" | "star" | "pixel" | "streak" | "ring" | "glint" | "drop";

interface Particle {
  shape: Shape;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Acceleration (px/s²): gravity, or a flame's lift. */
  ax: number;
  ay: number;
  /** Fraction of speed kept per second (1: none lost). */
  drag: number;
  /** Seconds lived; negative while waiting to start. */
  age: number;
  life: number;
  size: number;
  /** Size at the end, as a share of `size`. */
  shrink: number;
  colors: readonly string[];
  alpha: number;
  rotation: number;
  spin: number;
  /** Ring: vertical squash, so a wave hugs the line. */
  squash: number;
  /** Streaks and meteors: tail length in seconds of travel. */
  tail: number;
  /** Flickers as it fades (sparks, pixels). */
  flicker: boolean;
  /** Pops in (stars): grows quickly, then settles. */
  pop: boolean;
  /** Confetti: flutters as it falls. */
  flutter: number;
  /** Bolts: a jagged path, relative to (x, y). */
  path?: readonly (readonly [number, number])[];
  /** Spawned where this one ends (a firework rocket's shell, a meteor's impact). */
  onEnd?: (x: number, y: number) => Particle[];
}

interface Burst {
  particles: Particle[];
  /** The text's scroll offset when the burst began: it moves with the line it belongs to. */
  anchor: number;
  shift: () => number;
}

const COUNT: Record<CelebrationIntensity, number> = { low: 0.55, medium: 1, high: 1.6 };
const REACH: Record<CelebrationIntensity, number> = { low: 0.85, medium: 1, high: 1.15 };
/** Particle lifetimes below are for a 1.4 s celebration; the setting scales them. */
const BASE_DURATION_MS = 1400;

const random = (min: number, max: number) => min + Math.random() * (max - min);
const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)] as T;

function particle(partial: Partial<Particle> & Pick<Particle, "shape" | "x" | "y">): Particle {
  return {
    vx: 0,
    vy: 0,
    ax: 0,
    ay: 0,
    drag: 1,
    age: 0,
    life: 1,
    size: 4,
    shrink: 0.2,
    colors: ["#ffffff"],
    alpha: 1,
    rotation: 0,
    spin: 0,
    squash: 1,
    tail: 0,
    flicker: false,
    pop: false,
    flutter: 0,
    ...partial,
  };
}

interface Palette {
  hot: string;
  dark: boolean;
  /** The theme's accent and its shades: every burst is in the theme's colour. */
  c: AccentPalette;
}

/** The particles of one celebration, around (x, y), within `reach` pixels. */
function build(
  kind: CelebrationKind,
  x: number,
  y: number,
  reach: number,
  count: number,
  time: number,
  palette: Palette,
): Particle[] {
  const n = (value: number) => Math.max(1, Math.round(value * count));
  const t = (seconds: number) => seconds * time;
  const { hot, c } = palette;
  const list: Particle[] = [];
  const radial = (amount: number, make: (angle: number, speed: number) => Particle) => {
    for (let index = 0; index < amount; index++) {
      const angle = (index / amount) * Math.PI * 2 + random(-0.2, 0.2);
      list.push(make(angle, random(0.45, 1) * reach));
    }
  };

  switch (kind) {
    case "record-wpm": {
      const shades = [c.palest, c.lighter, c.light, c.accent];
      list.push(
        particle({ shape: "glow", x, y, size: 34, shrink: 2.2, life: t(0.4), colors: [c.accent] }),
      );
      list.push(
        particle({
          shape: "ring",
          x,
          y,
          size: reach * 0.15,
          shrink: 6,
          life: t(0.7),
          colors: [c.light],
          squash: 0.6,
        }),
      );
      radial(n(48), (angle, speed) =>
        particle({
          shape: "glow",
          x,
          y,
          vx: Math.cos(angle) * speed * 2,
          vy: Math.sin(angle) * speed * 1.5,
          ay: reach * 0.9,
          drag: 0.05,
          life: t(random(0.6, 1)),
          size: random(4, 8),
          colors: [pick(shades)],
        }),
      );
      radial(n(12), (angle, speed) =>
        particle({
          shape: "glint",
          x,
          y,
          vx: Math.cos(angle) * speed * 1.2,
          vy: Math.sin(angle) * speed,
          drag: 0.06,
          life: t(random(0.7, 1)),
          size: random(4, 7),
          colors: [c.palest],
          flicker: true,
        }),
      );
      // Stars and glints pop out with it, in the accent and its neighbouring hues.
      const stars = [c.light, c.warm, c.cool, c.lighter, c.accent];
      radial(n(14), (angle, speed) =>
        particle({
          shape: "star",
          x,
          y,
          vx: Math.cos(angle) * speed * 1.5,
          vy: Math.sin(angle) * speed * 1.1,
          drag: 0.08,
          life: t(random(0.7, 1)),
          size: random(6, 10),
          shrink: 0.4,
          colors: [pick(stars)],
          spin: random(-4, 4),
          pop: true,
        }),
      );
      radial(n(12), (angle, speed) =>
        particle({
          shape: "glint",
          x,
          y,
          vx: Math.cos(angle) * speed * 0.9,
          vy: Math.sin(angle) * speed * 0.7,
          drag: 0.1,
          life: t(random(0.5, 0.8)),
          age: -t(0.08),
          size: random(3, 5),
          colors: [hot],
          flicker: true,
        }),
      );
      break;
    }
    case "record-accuracy": {
      const tint = c.accent;
      for (let index = 0; index < 3; index++) {
        list.push(
          particle({
            shape: "ring",
            x,
            y,
            size: reach * 0.08,
            shrink: 10 - index * 2,
            life: t(0.75),
            age: -t(index * 0.12),
            colors: [index === 0 ? hot : tint],
            squash: 0.5,
            alpha: 1 - index * 0.25,
          }),
        );
      }
      for (let index = 0; index < n(18); index++) {
        const side = index % 2 ? 1 : -1;
        list.push(
          particle({
            shape: "dot",
            x,
            y: y + random(-4, 4),
            vx: side * reach * random(1, 2.2),
            vy: random(-20, 20),
            drag: 0.04,
            life: t(random(0.4, 0.7)),
            size: random(1.5, 2.5),
            colors: [tint],
          }),
        );
      }
      radial(n(12), (angle, speed) =>
        particle({
          shape: "glint",
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed * 0.8,
          drag: 0.08,
          life: t(random(0.6, 0.9)),
          size: random(4, 6),
          colors: [c.lighter],
          flicker: true,
        }),
      );
      break;
    }
  }
  return list;
}

/** Interpolates a list of colours over 0–1 (the nearest stop: no mixing, cheaper). */
function colorAt(colors: readonly string[], progress: number): string {
  return colors[Math.min(colors.length - 1, Math.floor(progress * colors.length))] ?? "#ffffff";
}

const sprites = new Map<string, HTMLCanvasElement>();
/** A soft round glow in one colour, drawn once and reused. */
function glowSprite(color: string): HTMLCanvasElement {
  let sprite = sprites.get(color);
  if (sprite) return sprite;
  sprite = document.createElement("canvas");
  sprite.width = 64;
  sprite.height = 64;
  const context = sprite.getContext("2d");
  if (context) {
    const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, "rgba(255,255,255,0.95)");
    gradient.addColorStop(0.18, color);
    gradient.addColorStop(0.5, `${color}66`);
    gradient.addColorStop(1, `${color}00`);
    context.fillStyle = gradient;
    context.fillRect(0, 0, 64, 64);
  }
  sprites.set(color, sprite);
  return sprite;
}

function drawStar(context: CanvasRenderingContext2D, radius: number) {
  context.beginPath();
  for (let point = 0; point < 10; point++) {
    const r = point % 2 ? radius * 0.45 : radius;
    const angle = (point / 10) * Math.PI * 2 - Math.PI / 2;
    context.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
  }
  context.closePath();
  context.fill();
}

/**
 * One canvas of celebrations. `play` starts a burst at a point in the canvas's own pixels;
 * bursts move with the text when it scrolls (`shift`: the text's current vertical offset).
 */
export class CelebrationStage {
  private readonly canvas: HTMLCanvasElement;
  private readonly context: CanvasRenderingContext2D | null;
  private bursts: Burst[] = [];
  private frame = 0;
  private last = 0;
  private width = 0;
  private height = 0;
  private additive = true;
  private readonly resize: ResizeObserver | null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.context = canvas.getContext("2d");
    this.resize =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => {
            this.fit();
          });
    this.resize?.observe(canvas);
  }

  private fit() {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    if (width === this.width && height === this.height) return;
    this.width = width;
    this.height = height;
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    this.context?.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  play(
    kind: CelebrationKind,
    at: { x: number; y: number },
    options: CelebrationOptions,
    shift: () => number = () => 0,
  ) {
    if (!this.context) return;
    this.fit();
    const style = getComputedStyle(this.canvas);
    // Light text means a dark theme: glows add up there; on a light theme they'd wash out.
    const text = style.color.match(/\d+(\.\d+)?/g)?.map(Number) ?? [255, 255, 255];
    const dark = ((text[0] ?? 0) + (text[1] ?? 0) + (text[2] ?? 0)) / 3 > 128;
    this.additive = dark;
    const c = paletteFor(style.getPropertyValue("--tl-accent").trim() || "#60a5fa");
    const reach = Math.min(220, Math.max(90, this.height * 0.75)) * REACH[options.intensity];
    const particles = build(
      kind,
      at.x,
      at.y,
      reach,
      COUNT[options.intensity],
      options.durationMs / BASE_DURATION_MS,
      { hot: dark ? "#ffffff" : "#0f172a", dark, c },
    );
    this.bursts.push({ particles, anchor: shift(), shift });
    if (!this.frame) {
      this.last = performance.now();
      this.frame = requestAnimationFrame(this.tick);
    }
  }

  private readonly tick = (now: number) => {
    const context = this.context;
    if (!context) return;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    context.clearRect(0, 0, this.width, this.height);
    context.globalCompositeOperation = this.additive ? "lighter" : "source-over";
    for (const burst of this.bursts) {
      const offset = burst.shift() - burst.anchor;
      const spawned: Particle[] = [];
      burst.particles = burst.particles.filter((item) => {
        item.age += dt;
        if (item.age < 0) return true;
        if (item.age >= item.life) {
          if (item.onEnd) spawned.push(...item.onEnd(item.x, item.y));
          return false;
        }
        const keep = item.drag === 1 ? 1 : Math.pow(item.drag, dt);
        item.vx = item.vx * keep + item.ax * dt;
        item.vy = item.vy * keep + item.ay * dt;
        item.x += item.vx * dt;
        item.y += item.vy * dt;
        item.rotation += item.spin * dt;
        this.draw(context, item, offset);
        return true;
      });
      burst.particles.push(...spawned);
    }
    this.bursts = this.bursts.filter((burst) => burst.particles.length > 0);
    if (this.bursts.length) this.frame = requestAnimationFrame(this.tick);
    else {
      this.frame = 0;
      context.clearRect(0, 0, this.width, this.height);
    }
  };

  private draw(context: CanvasRenderingContext2D, item: Particle, offset: number) {
    const progress = item.age / item.life;
    let alpha = item.alpha * (progress < 0.75 ? 1 : 1 - (progress - 0.75) / 0.25);
    if (item.flicker && progress > 0.4) alpha *= Math.random() < 0.3 ? 0.25 : 1;
    if (alpha <= 0.01) return;
    let size = item.size * (1 + (item.shrink - 1) * progress);
    if (item.pop)
      size *=
        progress < 0.15 ? (progress / 0.15) * 1.3 : 1.3 - Math.min(0.3, (progress - 0.15) * 1.2);
    const color = colorAt(item.colors, progress);
    const x = item.x;
    const y = item.y + offset;
    context.globalAlpha = alpha;
    switch (item.shape) {
      case "glow": {
        const sprite = glowSprite(color);
        const half = size;
        context.drawImage(sprite, x - half, y - half, half * 2, half * 2);
        break;
      }
      case "dot":
        context.fillStyle = color;
        context.beginPath();
        context.arc(x, y, Math.max(0.5, size), 0, Math.PI * 2);
        context.fill();
        break;
      case "pixel": {
        context.fillStyle = color;
        const step = 3;
        context.fillRect(Math.round(x / step) * step, Math.round(y / step) * step, size, size);
        break;
      }
      case "rect":
        context.save();
        context.translate(x, y);
        context.rotate(item.rotation);
        context.scale(Math.cos(item.age * item.flutter), 1);
        context.fillStyle = color;
        context.fillRect(-size / 2, -size / 4, size, size / 2);
        context.restore();
        break;
      case "star":
        context.save();
        context.translate(x, y);
        context.rotate(item.rotation);
        context.fillStyle = color;
        drawStar(context, size);
        context.restore();
        break;
      case "glint":
        context.strokeStyle = color;
        context.lineWidth = 1.2;
        context.beginPath();
        context.moveTo(x - size, y);
        context.lineTo(x + size, y);
        context.moveTo(x, y - size);
        context.lineTo(x, y + size);
        context.stroke();
        break;
      case "ring":
        context.strokeStyle = color;
        context.lineWidth = Math.max(0.6, 2.5 * (1 - progress));
        context.beginPath();
        context.ellipse(x, y, size, size * item.squash, 0, 0, Math.PI * 2);
        context.stroke();
        break;
      case "drop": {
        const angle = Math.atan2(item.vy, item.vx);
        context.save();
        context.translate(x, y);
        context.rotate(angle);
        context.fillStyle = color;
        context.beginPath();
        context.ellipse(0, 0, size * 1.6, size * 0.7, 0, 0, Math.PI * 2);
        context.fill();
        context.restore();
        break;
      }
      case "streak": {
        context.strokeStyle = color;
        context.lineWidth = size;
        context.lineCap = "round";
        context.beginPath();
        if (item.path) {
          const [first, ...rest] = item.path;
          if (first) context.moveTo(x + first[0], y + first[1]);
          for (const point of rest) context.lineTo(x + point[0], y + point[1]);
        } else {
          context.moveTo(x - item.vx * item.tail, y - item.vy * item.tail);
          context.lineTo(x, y);
        }
        context.stroke();
        break;
      }
    }
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.bursts = [];
    this.resize?.disconnect();
  }
}
