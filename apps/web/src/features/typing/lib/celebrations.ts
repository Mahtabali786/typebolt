import type { Celebration, CelebrationIntensity } from "@typinglab/shared";

/**
 * Milestone and record celebrations: particle bursts drawn on one canvas that sits over the
 * typing area (or a result figure), never the whole page. A canvas keeps each frame to a
 * few hundred small draws on one layer; the loop runs only while something is playing.
 */

/** Everything that can be played: the milestone effects, plus the special achievements. */
export type CelebrationKind = Celebration | "summit" | "record-wpm" | "record-accuracy";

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

/** A jagged bolt from (0, 0) to (dx, dy), with a branch or two. */
function boltPath(dx: number, dy: number, jag: number): (readonly [number, number])[] {
  const points: [number, number][] = [[0, 0]];
  const steps = 7;
  for (let index = 1; index < steps; index++) {
    const t = index / steps;
    points.push([dx * t + random(-jag, jag), dy * t + random(-jag * 0.4, jag * 0.4)]);
  }
  points.push([dx, dy]);
  return points;
}

interface Palette {
  hot: string;
  dark: boolean;
  accent: string;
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
  const { hot } = palette;
  const list: Particle[] = [];
  const radial = (amount: number, make: (angle: number, speed: number) => Particle) => {
    for (let index = 0; index < amount; index++) {
      const angle = (index / amount) * Math.PI * 2 + random(-0.2, 0.2);
      list.push(make(angle, random(0.45, 1) * reach));
    }
  };

  switch (kind) {
    case "electric-spark": {
      const colors = [hot, "#a5f3fc", "#22d3ee", "#38bdf8"];
      list.push(
        particle({
          shape: "glow",
          x,
          y,
          size: 26,
          shrink: 1.8,
          life: t(0.28),
          colors: ["#67e8f9"],
        }),
      );
      radial(n(30), (angle, speed) =>
        particle({
          shape: "streak",
          x,
          y,
          vx: Math.cos(angle) * speed * 3.2,
          vy: Math.sin(angle) * speed * 2.4,
          drag: 0.02,
          life: t(random(0.45, 0.8)),
          size: random(1.2, 2),
          tail: 0.05,
          colors,
          flicker: true,
        }),
      );
      for (let index = 0; index < n(4); index++) {
        const angle = random(0, Math.PI * 2);
        const length = reach * random(0.3, 0.55);
        list.push(
          particle({
            shape: "streak",
            x,
            y,
            life: t(random(0.22, 0.4)),
            age: -t(random(0, 0.45)),
            size: 1.6,
            colors: [hot, "#67e8f9"],
            flicker: true,
            path: boltPath(Math.cos(angle) * length, Math.sin(angle) * length * 0.7, 9),
          }),
        );
      }
      break;
    }
    case "star-pop": {
      const colors = ["#fde047", "#f9a8d4", "#a5f3fc", "#c4b5fd", "#fdba74"];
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
          colors: [pick(colors)],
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
    case "golden-explosion":
    case "record-wpm": {
      const gold = ["#fff7d6", "#fde68a", "#fbbf24", "#f59e0b"];
      list.push(
        particle({ shape: "glow", x, y, size: 34, shrink: 2.2, life: t(0.4), colors: ["#fbbf24"] }),
      );
      list.push(
        particle({
          shape: "ring",
          x,
          y,
          size: reach * 0.15,
          shrink: 6,
          life: t(0.7),
          colors: ["#fcd34d"],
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
          colors: [pick(gold)],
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
          colors: ["#fff7d6"],
          flicker: true,
        }),
      );
      if (kind === "record-wpm") list.push(...build("star-pop", x, y, reach, count, time, palette));
      break;
    }
    case "cosmic-blast": {
      const colors = ["#c084fc", "#818cf8", "#f0abfc", "#60a5fa"];
      list.push(
        particle({ shape: "glow", x, y, size: 40, shrink: 1.6, life: t(0.6), colors: ["#a855f7"] }),
      );
      list.push(
        particle({
          shape: "ring",
          x,
          y,
          size: reach * 0.1,
          shrink: 8,
          life: t(0.8),
          colors: ["#c4b5fd"],
          squash: 0.55,
        }),
      );
      radial(n(40), (angle, speed) =>
        particle({
          shape: "glow",
          x,
          y,
          // A swirl: outwards and around.
          vx: Math.cos(angle) * speed * 1.4 - Math.sin(angle) * speed * 0.7,
          vy: (Math.sin(angle) * speed * 1.4 + Math.cos(angle) * speed * 0.7) * 0.7,
          drag: 0.12,
          life: t(random(0.7, 1)),
          size: random(4, 9),
          colors: [pick(colors)],
        }),
      );
      for (let index = 0; index < n(20); index++) {
        list.push(
          particle({
            shape: "dot",
            x: x + random(-reach, reach),
            y: y + random(-reach * 0.5, reach * 0.5),
            life: t(random(0.5, 1)),
            age: -t(random(0, 0.3)),
            size: random(1, 2),
            colors: [hot],
            flicker: true,
          }),
        );
      }
      break;
    }
    case "lightning-strike": {
      const colors = [hot, "#bfdbfe", "#93c5fd"];
      for (let index = 0; index < n(2); index++) {
        const fromX = random(-reach * 0.35, reach * 0.35);
        list.push(
          particle({
            shape: "streak",
            x: x + fromX,
            y: y - reach * 0.9,
            life: t(0.35),
            age: -t(index * 0.12),
            size: 2.2,
            colors,
            flicker: true,
            path: boltPath(-fromX, reach * 0.9, 14),
          }),
        );
      }
      list.push(
        particle({
          shape: "glow",
          x,
          y,
          size: 44,
          shrink: 1.4,
          life: t(0.35),
          colors: ["#93c5fd"],
        }),
      );
      radial(n(16), (angle, speed) =>
        particle({
          shape: "streak",
          x,
          y,
          vx: Math.cos(angle) * speed * 2,
          vy: -Math.abs(Math.sin(angle)) * speed * 2,
          ay: reach * 2,
          drag: 0.1,
          life: t(random(0.3, 0.55)),
          age: -t(0.05),
          size: 1.4,
          tail: 0.04,
          colors,
          flicker: true,
        }),
      );
      break;
    }
    case "confetti-shower": {
      const colors = ["#f43f5e", "#f59e0b", "#22c55e", "#3b82f6", "#a855f7", "#ec4899", "#14b8a6"];
      for (let index = 0; index < n(60); index++) {
        list.push(
          particle({
            shape: "rect",
            x: x + random(-reach * 1.2, reach * 1.2),
            y: y - reach * random(0.4, 0.9),
            vx: random(-30, 30),
            vy: random(-60, 10),
            ay: reach * 1.1,
            drag: 0.25,
            life: t(random(1, 1.4)),
            age: -t(random(0, 0.25)),
            size: random(4, 7),
            shrink: 1,
            colors: [pick(colors)],
            rotation: random(0, Math.PI),
            spin: random(-6, 6),
            flutter: random(6, 12),
          }),
        );
      }
      break;
    }
    case "fire-burst": {
      const flame = ["#fff7cc", "#fde047", "#fb923c", "#ef4444", "#7f1d1d"];
      radial(n(50), (angle, speed) =>
        particle({
          shape: "glow",
          x: x + random(-6, 6),
          y,
          vx: Math.cos(angle) * speed * 0.9,
          vy: Math.sin(angle) * speed * 0.5 - speed * 0.6,
          ay: -reach * 0.6,
          drag: 0.15,
          life: t(random(0.6, 1)),
          size: random(6, 12),
          shrink: 0.15,
          colors: flame,
        }),
      );
      for (let index = 0; index < n(12); index++) {
        list.push(
          particle({
            shape: "dot",
            x: x + random(-10, 10),
            y,
            vx: random(-40, 40),
            vy: -reach * random(1, 1.8),
            drag: 0.3,
            life: t(random(0.6, 1)),
            age: -t(random(0, 0.2)),
            size: random(1.2, 2.2),
            colors: ["#fde047", "#fb923c"],
            flicker: true,
          }),
        );
      }
      break;
    }
    case "shockwave":
    case "record-accuracy": {
      const tint = kind === "record-accuracy" ? "#34d399" : palette.accent;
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
      if (kind === "record-accuracy") {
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
            colors: ["#a7f3d0"],
            flicker: true,
          }),
        );
      }
      break;
    }
    case "fireworks": {
      const shells = [
        ["#fda4af", "#f43f5e"],
        ["#fde68a", "#f59e0b"],
        ["#a5f3fc", "#06b6d4"],
        ["#d8b4fe", "#a855f7"],
      ];
      for (let index = 0; index < n(3); index++) {
        const colors = pick(shells);
        const targetX = x + random(-reach * 0.8, reach * 0.8);
        const rise = reach * random(0.45, 0.75);
        const flight = 0.32;
        list.push(
          particle({
            shape: "streak",
            x: targetX + random(-10, 10),
            y: y + reach * 0.15,
            vy: -(rise + reach * 0.15) / flight,
            life: t(flight),
            age: -t(index * 0.18),
            size: 1.6,
            tail: 0.06,
            colors: [hot, colors[0] ?? hot],
            onEnd: (endX, endY) => {
              const sparks: Particle[] = [];
              const amount = Math.max(8, Math.round(26 * count));
              for (let spark = 0; spark < amount; spark++) {
                const angle = (spark / amount) * Math.PI * 2;
                const speed = reach * random(0.7, 1);
                sparks.push(
                  particle({
                    shape: "streak",
                    x: endX,
                    y: endY,
                    vx: Math.cos(angle) * speed,
                    vy: Math.sin(angle) * speed,
                    ay: reach * 0.7,
                    drag: 0.18,
                    life: t(random(0.6, 0.85)),
                    size: 1.6,
                    tail: 0.05,
                    colors,
                    flicker: true,
                  }),
                );
              }
              sparks.push(
                particle({
                  shape: "glow",
                  x: endX,
                  y: endY,
                  size: 22,
                  shrink: 1.8,
                  life: t(0.25),
                  colors: [colors[1] ?? hot],
                }),
              );
              return sparks;
            },
          }),
        );
      }
      break;
    }
    case "pixel-explosion": {
      const colors = ["#22d3ee", "#a3e635", "#facc15", "#f472b6", "#818cf8", "#fb7185"];
      radial(n(50), (angle, speed) =>
        particle({
          shape: "pixel",
          x,
          y,
          vx: Math.cos(angle) * speed * 1.7,
          vy: Math.sin(angle) * speed * 1.2 - speed * 0.3,
          ay: reach * 1.2,
          drag: 0.15,
          life: t(random(0.6, 1)),
          size: pick([3, 4, 5]),
          shrink: 1,
          colors: [pick(colors)],
          flicker: true,
        }),
      );
      break;
    }
    case "meteor-shower": {
      const colors = [hot, "#fed7aa", "#fb923c"];
      for (let index = 0; index < n(7); index++) {
        const fromLeft = index % 2 === 0;
        const endX = x + random(-reach * 0.9, reach * 0.9);
        const endY = y + random(-6, 6);
        const flight = 0.4;
        const dx = (fromLeft ? 1 : -1) * reach * 0.8;
        const dy = reach * 0.9;
        list.push(
          particle({
            shape: "streak",
            x: endX - dx,
            y: endY - dy,
            vx: dx / flight,
            vy: dy / flight,
            life: t(flight),
            age: -t(index * 0.09),
            size: 2,
            tail: 0.12,
            colors,
            onEnd: (impactX, impactY) => {
              const sparks: Particle[] = [];
              for (let spark = 0; spark < 6; spark++) {
                const angle = random(Math.PI * 1.1, Math.PI * 1.9);
                sparks.push(
                  particle({
                    shape: "dot",
                    x: impactX,
                    y: impactY,
                    vx: Math.cos(angle) * reach,
                    vy: Math.sin(angle) * reach * 0.8,
                    ay: reach * 2,
                    life: t(random(0.25, 0.4)),
                    size: 1.6,
                    colors: ["#fed7aa"],
                  }),
                );
              }
              sparks.push(
                particle({
                  shape: "glow",
                  x: impactX,
                  y: impactY,
                  size: 16,
                  shrink: 1.5,
                  life: t(0.2),
                  colors: ["#fb923c"],
                }),
              );
              return sparks;
            },
          }),
        );
      }
      break;
    }
    case "water-splash": {
      const colors = ["#e0f2fe", "#7dd3fc", "#38bdf8", "#0ea5e9"];
      for (let index = 0; index < n(40); index++) {
        const angle = random(-Math.PI * 0.92, -Math.PI * 0.08);
        const speed = reach * random(1, 1.9);
        list.push(
          particle({
            shape: "drop",
            x: x + random(-6, 6),
            y,
            vx: Math.cos(angle) * speed * 0.8,
            vy: Math.sin(angle) * speed,
            ay: reach * 4.2,
            life: t(random(0.55, 0.8)),
            size: random(2.5, 4.5),
            shrink: 0.6,
            colors: [pick(colors)],
          }),
        );
      }
      for (let index = 0; index < 2; index++) {
        list.push(
          particle({
            shape: "ring",
            x,
            y: y + 4,
            size: reach * 0.08,
            shrink: 7,
            life: t(0.8),
            age: -t(index * 0.18),
            colors: ["#7dd3fc"],
            squash: 0.3,
          }),
        );
      }
      break;
    }
    case "summit": {
      // The top milestone: a crown of rays, a golden wave and a shower of stars.
      for (let index = 0; index < 12; index++) {
        const angle = (index / 12) * Math.PI * 2;
        list.push(
          particle({
            shape: "streak",
            x,
            y,
            life: t(0.6),
            size: 2,
            colors: ["#fff7d6", "#fbbf24"],
            path: [
              [Math.cos(angle) * reach * 0.15, Math.sin(angle) * reach * 0.1],
              [Math.cos(angle) * reach * 0.75, Math.sin(angle) * reach * 0.5],
            ],
          }),
        );
      }
      list.push(...build("golden-explosion", x, y, reach, count, time, palette));
      list.push(
        ...build("shockwave", x, y, reach, count * 0.6, time, { ...palette, accent: "#fbbf24" }),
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
    const accent = style.getPropertyValue("--tl-accent").trim() || "#60a5fa";
    const reach = Math.min(220, Math.max(90, this.height * 0.75)) * REACH[options.intensity];
    const particles = build(
      kind,
      at.x,
      at.y,
      reach,
      COUNT[options.intensity],
      options.durationMs / BASE_DURATION_MS,
      { hot: dark ? "#ffffff" : "#0f172a", dark, accent },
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
