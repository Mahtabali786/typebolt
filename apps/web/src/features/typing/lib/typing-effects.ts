import {
  TYPING_EFFECTS,
  type KeystrokeEffect,
  type RaceEffect,
  type TypingDisplay,
  type TypingEffect,
} from "@typinglab/shared";
import { gsap } from "gsap";

/**
 * Typing effects: a correctly typed character leaving in style (dissolving, exploding,
 * flying away…), drawn on one canvas over the text.
 *
 * They are built never to touch typing. The keystroke path only queues the character's
 * element; on the next animation frame the engine reads its position once, and from then on
 * everything is drawn on the canvas, which is outside the text's layout. The text, the caret,
 * the engine's scores and its timing are never read or changed. Nothing runs while no effect
 * is alive, and the number of particles is capped so a burst of fast typing stays at 60 fps.
 */

/** How effects play: fully, gently (reduced motion: a fade in place) or not at all. */
export type EffectMode = "full" | "gentle" | "off";

export type EffectSettings = Pick<
  TypingDisplay,
  | "typingEffect"
  | "typingEffectRandom"
  | "typingEffectSpeed"
  | "typingEffectIntensity"
  | "particleDensity"
  | "keystrokeEffect"
>;

/** Base duration of each effect at 100% speed, in ms. */
export const EFFECT_DURATION: Record<TypingEffect | "fade", number> = {
  "particle-dissolve": 650,
  "mini-explosion": 520,
  "smoke-fade": 900,
  glitch: 420,
  "liquid-splash": 650,
  "shrink-fade": 380,
  "fold-collapse": 450,
  "fly-away": 560,
  "magnetic-pull": 480,
  "rotation-fade": 560,
  "vertical-drop": 700,
  "fade-out": 320,
  "scale-down": 360,
  "blur-away": 420,
  "slide-up": 380,
  "slide-down": 380,
  dissolve: 620,
  "soft-pop": 380,
  fade: 260,
};

/** Particles each effect releases at 100% density. */
const PARTICLES: Record<TypingEffect, number> = {
  "particle-dissolve": 16,
  "mini-explosion": 18,
  "smoke-fade": 6,
  glitch: 5,
  "liquid-splash": 10,
  "shrink-fade": 4,
  "fold-collapse": 3,
  "fly-away": 4,
  "magnetic-pull": 8,
  "rotation-fade": 4,
  "vertical-drop": 3,
  // The quiet ones leave no sparks; dissolve crumbles into fine grains, soft pop a ring.
  "fade-out": 0,
  "scale-down": 0,
  "blur-away": 0,
  "slide-up": 0,
  "slide-down": 0,
  dissolve: 12,
  "soft-pop": 1,
};

/** Hard caps: beyond them the oldest go first, so a frame never has unbounded work. */
export const MAX_PARTICLES = 500;
export const MAX_GLYPHS = 90;

/** A small, fast hash: the same character index gives the same number on every screen. */
export function hashIndex(index: number): number {
  let h = Math.imul(index ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/**
 * The effect for one character. Random mode picks from all of them by the character's
 * position in the text, so a rival's random effects look the same on every screen.
 */
export function pickEffect(choice: TypingEffect | "random", index: number): TypingEffect {
  if (choice !== "random") return choice;
  return TYPING_EFFECTS[hashIndex(index) % TYPING_EFFECTS.length] ?? "shrink-fade";
}

/** A player's settings as the choice rivals see (mirrors `raceEffectOf`). */
export function effectChoice(settings: EffectSettings): TypingEffect | "random" {
  return settings.typingEffectRandom ? "random" : settings.typingEffect;
}

/** Particle count for an effect at a density (0–100%); 0% gives none. */
export function particleCount(effect: TypingEffect, density: number): number {
  return Math.round((PARTICLES[effect] * Math.max(0, density)) / 100);
}

/** Duration in ms at a speed (percent: 200% plays twice as fast). */
export function effectDuration(effect: TypingEffect | "fade", speed: number): number {
  return EFFECT_DURATION[effect] / (Math.max(10, speed) / 100);
}

/** Who plays effects: never while typing blind (they would tell right from wrong). */
export function effectMode(
  display: Pick<TypingDisplay, "typingEffects" | "reducedMotion" | "motion">,
  systemReducedMotion: boolean,
): EffectMode {
  if (!display.typingEffects || display.motion === "off") return "off";
  return systemReducedMotion || display.reducedMotion ? "gentle" : "full";
}

// --- The canvas engine -----------------------------------------------------------------------

type Shape = "square" | "circle" | "puff" | "ring" | "streak" | "block";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Gravity (px/s²) and drag (per second, 0 = none). */
  gravity: number;
  drag: number;
  size: number;
  /** Size change per second (puffs swell, sparks shrink). */
  grow: number;
  age: number;
  life: number;
  alpha: number;
  color: string;
  shape: Shape;
  /** Magnetic pull: a point the particle accelerates towards. */
  pull?: { x: number; y: number; strength: number };
}

interface Glyph {
  char: string;
  /** Centre of the character's box, its size, and where its effect may head. */
  cx: number;
  cy: number;
  width: number;
  height: number;
  toward: { x: number; y: number } | null;
  font: string;
  fontPx: number;
  color: string;
  accent: string;
  effect: TypingEffect | "fade";
  age: number;
  duration: number;
  /** 0.1–1: how far things travel and turn. */
  intensity: number;
  alpha: number;
  seed: number;
}

export interface SpawnRequest {
  /** The character's element: read once, on the next frame. */
  element: HTMLElement;
  effect: TypingEffect | "fade";
  settings: Pick<EffectSettings, "typingEffectSpeed" | "typingEffectIntensity" | "particleDensity">;
  /** Colour for particles; defaults to the theme's accent. */
  color?: string | undefined;
  /** Rivals' effects are drawn lighter. */
  alpha?: number;
  /** The caret's element, for effects that head towards it. */
  toward?: HTMLElement | null;
  /** Also play a ring at the character (the impact keystroke effect). */
  ring?: boolean;
  /** Runs in the frame the effect appears, for animations on the text to start with it. */
  onSpawn?: () => void;
}

const random = (seed: number) => {
  // Mulberry32: a deterministic stream per glyph, so a glyph's glitch doesn't flicker randomly.
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const easeOut = (t: number) => 1 - (1 - t) * (1 - t);
const easeIn = (t: number) => t * t;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/**
 * One canvas, many effects. `queue` is all the keystroke path calls; positions are read and
 * effects drawn in animation frames, and the loop stops when nothing is left to draw.
 */
export class EffectsEngine {
  private readonly glyphs: Glyph[] = [];
  private readonly particles: Particle[] = [];
  private readonly pending: SpawnRequest[] = [];
  private frame = 0;
  private last = 0;
  private dpr = 1;
  private seed = 1;
  private context: CanvasRenderingContext2D | null;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.context = canvas.getContext("2d");
    this.resize();
  }

  /** Matches the canvas's pixels to its size on screen (call when it resizes). */
  resize(): void {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.round(this.canvas.clientWidth * this.dpr);
    const height = Math.round(this.canvas.clientHeight * this.dpr);
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;
  }

  /** Queues an effect for a character; costs nothing on the keystroke itself. */
  queue(request: SpawnRequest): void {
    this.pending.push(request);
    this.start();
  }

  /** Whether anything is still drawing (tests, previews). */
  get busy(): boolean {
    return this.glyphs.length > 0 || this.particles.length > 0 || this.pending.length > 0;
  }

  destroy(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.glyphs.length = 0;
    this.particles.length = 0;
    this.pending.length = 0;
    this.context = null;
  }

  private start() {
    if (this.frame || !this.context) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  private readonly tick = (now: number) => {
    this.frame = 0;
    const context = this.context;
    if (!context) return;
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    if (this.pending.length > 0) this.spawnPending();
    this.step(dt);
    this.draw(context);
    if (this.glyphs.length > 0 || this.particles.length > 0) {
      this.frame = requestAnimationFrame(this.tick);
    }
  };

  private spawnPending() {
    const origin = this.canvas.getBoundingClientRect();
    for (const request of this.pending.splice(0)) {
      if (!request.element.isConnected) continue;
      this.spawn(request, origin);
    }
    // Over the caps, the oldest effects go first.
    if (this.glyphs.length > MAX_GLYPHS) this.glyphs.splice(0, this.glyphs.length - MAX_GLYPHS);
    if (this.particles.length > MAX_PARTICLES) {
      this.particles.splice(0, this.particles.length - MAX_PARTICLES);
    }
  }

  private spawn(request: SpawnRequest, origin: DOMRect) {
    const { element, settings } = request;
    const box = element.getBoundingClientRect();
    if (box.width === 0 && box.height === 0) return;
    const style = getComputedStyle(element);
    const char = element.textContent;
    const accent =
      request.color ?? (style.getPropertyValue("--tl-accent").trim() || "rgb(64, 96, 244)");
    const fontPx = parseFloat(style.fontSize) || 24;
    const towardBox = request.toward?.isConnected ? request.toward.getBoundingClientRect() : null;
    const glyph: Glyph = {
      char,
      cx: box.left - origin.left + box.width / 2,
      cy: box.top - origin.top + box.height / 2,
      width: box.width,
      height: Math.max(box.height, fontPx),
      toward: towardBox && {
        x: towardBox.left - origin.left + towardBox.width / 2,
        y: towardBox.top - origin.top + towardBox.height / 2,
      },
      font: `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`,
      fontPx,
      color: style.color,
      accent,
      effect: request.effect,
      age: 0,
      duration: effectDuration(request.effect, settings.typingEffectSpeed) / 1000,
      intensity: clamp01(settings.typingEffectIntensity / 100),
      alpha: request.alpha ?? 1,
      seed: this.seed++,
    };
    if (char.trim() !== "") this.glyphs.push(glyph);
    if (glyph.effect !== "fade") {
      this.burst(glyph, particleCount(glyph.effect, settings.particleDensity));
    }
    if (request.ring) this.ring(glyph);
    request.onSpawn?.();
  }

  private add(particle: Omit<Particle, "age">) {
    this.particles.push({ ...particle, age: 0 });
  }

  private ring(glyph: Glyph) {
    this.add({
      x: glyph.cx,
      y: glyph.cy,
      vx: 0,
      vy: 0,
      gravity: 0,
      drag: 0,
      size: glyph.height * 0.2,
      grow: glyph.height * (1.6 + glyph.intensity * 1.8),
      life: 0.32,
      alpha: 0.7 * glyph.alpha,
      color: glyph.accent,
      shape: "ring",
    });
  }

  /** The particles an effect releases when it starts. */
  private burst(glyph: Glyph, count: number) {
    const rand = random(glyph.seed * 7919);
    const em = glyph.height;
    const k = 0.4 + glyph.intensity * 0.9;
    const life = glyph.duration;
    const alpha = glyph.alpha;
    const left = glyph.cx - glyph.width / 2;
    const top = glyph.cy - em / 2;
    for (let i = 0; i < count; i++) {
      const r = rand();
      const r2 = rand();
      const color = r < 0.5 ? glyph.accent : glyph.color;
      switch (glyph.effect) {
        case "particle-dissolve":
          this.add({
            x: left + rand() * glyph.width,
            y: top + em * 0.15 + rand() * em * 0.7,
            vx: (r - 0.3) * em * 1.4 * k,
            vy: -(0.6 + r2) * em * 1.3 * k,
            gravity: -em * 0.6,
            drag: 1.2,
            size: em * (0.05 + rand() * 0.06),
            grow: -em * 0.04,
            life: life * (0.7 + rand() * 0.6),
            alpha,
            color,
            shape: "square",
          });
          break;
        case "mini-explosion": {
          const angle = (i / Math.max(1, count)) * Math.PI * 2 + r * 0.6;
          const speed = em * (3 + r2 * 4) * k;
          this.add({
            x: glyph.cx,
            y: glyph.cy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            gravity: em * 4,
            drag: 4,
            size: em * (0.05 + rand() * 0.07),
            grow: -em * 0.08,
            life: life * (0.6 + rand() * 0.6),
            alpha,
            color: r < 0.35 ? "#ffcf5a" : glyph.accent,
            shape: r2 < 0.5 ? "circle" : "streak",
          });
          break;
        }
        case "smoke-fade":
          this.add({
            x: glyph.cx + (r - 0.5) * glyph.width,
            y: glyph.cy + (r2 - 0.3) * em * 0.4,
            vx: (rand() - 0.5) * em * 0.5 * k,
            vy: -em * (0.5 + rand() * 0.6) * k,
            gravity: 0,
            drag: 0.8,
            size: em * 0.18,
            grow: em * (0.6 + k * 0.5),
            life: life * (0.8 + rand() * 0.4),
            alpha: 0.32 * alpha,
            color: glyph.color,
            shape: "puff",
          });
          break;
        case "glitch":
          this.add({
            x: left + r * glyph.width * 1.4 - glyph.width * 0.2,
            y: top + r2 * em,
            vx: (rand() - 0.5) * em * 2 * k,
            vy: 0,
            gravity: 0,
            drag: 6,
            size: em * (0.08 + rand() * 0.16),
            grow: 0,
            life: life * (0.4 + rand() * 0.6),
            alpha: 0.8 * alpha,
            color: r < 0.5 ? "#ff2a6d" : "#05d9e8",
            shape: "block",
          });
          break;
        case "liquid-splash": {
          const side = r < 0.5 ? -1 : 1;
          this.add({
            x: glyph.cx + side * glyph.width * 0.2,
            y: glyph.cy + em * 0.3,
            vx: side * em * (0.6 + r2 * 2) * k,
            vy: -em * (2 + rand() * 2.5) * k,
            gravity: em * 14,
            drag: 0.4,
            size: em * (0.05 + rand() * 0.06),
            grow: 0,
            life: life * (0.8 + rand() * 0.5),
            alpha,
            color: glyph.accent,
            shape: "circle",
          });
          break;
        }
        case "magnetic-pull": {
          const target = glyph.toward ?? { x: glyph.cx + em, y: glyph.cy };
          this.add({
            x: left + rand() * glyph.width,
            y: top + rand() * em,
            vx: (r - 0.5) * em * 2,
            vy: (r2 - 0.5) * em * 2,
            gravity: 0,
            drag: 3,
            size: em * (0.04 + rand() * 0.04),
            grow: -em * 0.05,
            life: life * (0.8 + rand() * 0.4),
            alpha,
            color: glyph.accent,
            shape: "circle",
            pull: { x: target.x, y: target.y, strength: em * 40 * k },
          });
          break;
        }
        case "dissolve":
          this.add({
            x: left + rand() * glyph.width,
            y: top + em * 0.1 + rand() * em * 0.8,
            vx: (r - 0.5) * em * 0.5 * k,
            vy: (r2 - 0.3) * em * 0.4 * k,
            gravity: em * 0.3,
            drag: 2,
            size: em * (0.03 + rand() * 0.04),
            grow: 0,
            life: life * (0.6 + rand() * 0.5),
            alpha: 0.8 * alpha,
            color: glyph.color,
            shape: "square",
          });
          break;
        case "soft-pop":
          this.add({
            x: glyph.cx,
            y: glyph.cy,
            vx: 0,
            vy: 0,
            gravity: 0,
            drag: 0,
            size: em * 0.25,
            grow: em * (0.9 + glyph.intensity),
            life: life * 0.9,
            alpha: 0.35 * alpha,
            color: glyph.accent,
            shape: "ring",
          });
          break;
        case "fly-away":
          this.add({
            x: glyph.cx - glyph.width * 0.4,
            y: glyph.cy + (r - 0.5) * em * 0.6,
            vx: em * (5 + r2 * 4) * k,
            vy: -em * 0.6 * k,
            gravity: 0,
            drag: 2,
            size: em * 0.05,
            grow: 0,
            life: life * 0.6,
            alpha: 0.7 * alpha,
            color: glyph.accent,
            shape: "streak",
          });
          break;
        default:
          // Shrink, fold, rotation and drop: a few soft sparks.
          this.add({
            x: glyph.cx + (r - 0.5) * glyph.width,
            y: glyph.cy + (r2 - 0.5) * em * 0.6,
            vx: (rand() - 0.5) * em * 1.2 * k,
            vy: -em * (0.4 + rand()) * k,
            gravity: em * 1.5,
            drag: 1.5,
            size: em * (0.04 + rand() * 0.04),
            grow: -em * 0.05,
            life: life * (0.6 + rand() * 0.5),
            alpha: 0.85 * alpha,
            color: glyph.accent,
            shape: "circle",
          });
      }
    }
  }

  private step(dt: number) {
    for (let i = this.glyphs.length - 1; i >= 0; i--) {
      const glyph = this.glyphs[i];
      if (!glyph) continue;
      glyph.age += dt;
      if (glyph.age >= glyph.duration) this.removeAt(this.glyphs, i);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      if (!p) continue;
      p.age += dt;
      if (p.age >= p.life || p.size <= 0.2) {
        this.removeAt(this.particles, i);
        continue;
      }
      if (p.pull) {
        const dx = p.pull.x - p.x;
        const dy = p.pull.y - p.y;
        const distance = Math.hypot(dx, dy) || 1;
        p.vx += (dx / distance) * p.pull.strength * dt;
        p.vy += (dy / distance) * p.pull.strength * dt;
      }
      p.vy += p.gravity * dt;
      const drag = Math.max(0, 1 - p.drag * dt);
      p.vx *= drag;
      p.vy *= drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.size += p.grow * dt;
    }
  }

  /** Order doesn't matter: swap with the last and pop, no shifting. */
  private removeAt(list: unknown[], index: number) {
    const lastItem = list.pop();
    if (index < list.length && lastItem !== undefined) list[index] = lastItem;
  }

  private draw(context: CanvasRenderingContext2D) {
    const { dpr } = this;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, this.canvas.width, this.canvas.height);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const p of this.particles) drawParticle(context, p);
    context.textAlign = "center";
    context.textBaseline = "middle";
    for (const glyph of this.glyphs) drawGlyph(context, glyph, dpr);
    context.globalAlpha = 1;
  }
}

function drawParticle(context: CanvasRenderingContext2D, p: Particle) {
  const t = p.age / p.life;
  const fade = 1 - t;
  context.globalAlpha = Math.max(0, p.alpha * fade);
  context.fillStyle = p.color;
  context.strokeStyle = p.color;
  const size = Math.max(0.5, p.size);
  switch (p.shape) {
    case "square":
    case "block":
      context.fillRect(
        p.x - size / 2,
        p.y - size / 2,
        size,
        p.shape === "block" ? size * 0.35 : size,
      );
      break;
    case "circle":
      context.beginPath();
      context.arc(p.x, p.y, size / 2, 0, Math.PI * 2);
      context.fill();
      break;
    case "puff": {
      // A soft cloud: a radial gradient from the colour to transparent (no blur filters).
      const gradient = context.createRadialGradient(p.x, p.y, 0, p.x, p.y, size);
      gradient.addColorStop(0, p.color);
      gradient.addColorStop(1, "transparent");
      context.fillStyle = gradient;
      context.beginPath();
      context.arc(p.x, p.y, size, 0, Math.PI * 2);
      context.fill();
      break;
    }
    case "ring":
      context.lineWidth = Math.max(1, 2.5 * fade);
      context.beginPath();
      context.arc(p.x, p.y, size, 0, Math.PI * 2);
      context.stroke();
      break;
    case "streak": {
      const speed = Math.hypot(p.vx, p.vy) || 1;
      const length = Math.min(size * 8, speed * 0.04);
      context.lineWidth = size * 0.6;
      context.lineCap = "round";
      context.beginPath();
      context.moveTo(p.x, p.y);
      context.lineTo(p.x - (p.vx / speed) * length, p.y - (p.vy / speed) * length);
      context.stroke();
      break;
    }
  }
}

/** Where and how a glyph is drawn at a moment of its effect. */
export interface GlyphFrame {
  dx: number;
  dy: number;
  scaleX: number;
  scaleY: number;
  rotate: number;
  alpha: number;
  /** Fold and splash pivot on the glyph's baseline instead of its centre. */
  anchorBottom: boolean;
  /** A blur in px (blur away), where the canvas supports filters. */
  blur?: number;
}

/** The glyph's transform for an effect at progress t (0–1), intensity k (0–1), size em. */
export function glyphFrame(
  effect: TypingEffect | "fade",
  t: number,
  k: number,
  em: number,
  toward: { x: number; y: number } | null = null,
): GlyphFrame {
  const frame: GlyphFrame = {
    dx: 0,
    dy: 0,
    scaleX: 1,
    scaleY: 1,
    rotate: 0,
    alpha: 1 - t,
    anchorBottom: false,
  };
  const reach = 0.4 + k * 0.9;
  switch (effect) {
    case "fade":
      break;
    case "particle-dissolve":
      frame.alpha = 1 - easeOut(clamp01(t * 1.6));
      frame.dy = -em * 0.12 * reach * t;
      break;
    case "mini-explosion":
      frame.alpha = 1 - clamp01(t * 2.6);
      frame.scaleX = frame.scaleY = 1 + 0.6 * reach * easeOut(t);
      break;
    case "smoke-fade":
      frame.dy = -em * 0.5 * reach * easeOut(t);
      frame.scaleX = frame.scaleY = 1 + 0.2 * t;
      frame.alpha = 1 - easeOut(t);
      break;
    case "glitch":
      frame.alpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
      break;
    case "liquid-splash":
      frame.anchorBottom = true;
      frame.scaleY = 1 - 0.85 * easeOut(t);
      frame.scaleX = 1 + 0.6 * reach * easeOut(t);
      frame.alpha = 1 - easeIn(t);
      break;
    case "shrink-fade":
      frame.scaleX = frame.scaleY = 1 - easeIn(t);
      break;
    case "fold-collapse":
      frame.anchorBottom = true;
      frame.scaleY = Math.cos((t * Math.PI) / 2);
      frame.scaleX = 1 + 0.15 * reach * Math.sin(t * Math.PI);
      frame.alpha = 1 - easeIn(t);
      break;
    case "fly-away":
      frame.dx = em * 3 * reach * easeIn(t);
      frame.dy = -em * 0.8 * reach * t;
      frame.rotate = 0.35 * reach * t;
      break;
    case "magnetic-pull": {
      const p = easeIn(t);
      if (toward) {
        frame.dx = toward.x * p;
        frame.dy = toward.y * p;
      } else frame.dx = em * p;
      frame.scaleX = frame.scaleY = 1 - 0.7 * p;
      frame.alpha = 1 - p * p * p;
      break;
    }
    case "rotation-fade":
      frame.rotate = t * Math.PI * (0.6 + reach);
      frame.scaleX = frame.scaleY = 1 - 0.6 * t;
      break;
    case "fade-out":
      frame.alpha = 1 - easeOut(t);
      break;
    case "scale-down":
      frame.scaleX = frame.scaleY = 1 - 0.65 * easeOut(t);
      frame.alpha = 1 - easeIn(t);
      break;
    case "blur-away":
      frame.scaleX = frame.scaleY = 1 + 0.12 * reach * t;
      frame.alpha = 1 - easeOut(t);
      frame.blur = em * 0.18 * reach * t;
      break;
    case "slide-up":
      frame.dy = -em * 0.55 * reach * easeOut(t);
      frame.alpha = 1 - easeIn(t);
      break;
    case "slide-down":
      frame.dy = em * 0.55 * reach * easeOut(t);
      frame.alpha = 1 - easeIn(t);
      break;
    case "dissolve":
      frame.alpha = 1 - easeOut(clamp01(t * 1.3));
      break;
    case "soft-pop":
      frame.scaleX = frame.scaleY = 1 + 0.32 * reach * easeOut(t);
      frame.alpha = 1 - easeIn(t);
      break;
    case "vertical-drop":
      // A small hop, then a fall.
      frame.dy = em * (2.6 * reach * easeIn(t) - 0.35 * reach * Math.sin(t * Math.PI));
      frame.rotate = 0.45 * reach * t;
      frame.alpha = 1 - easeIn(t);
      break;
  }
  return frame;
}

/**
 * Each character drawn once into a small bitmap (per font, colour and pixel ratio) and then
 * copied each frame. Setting the font and drawing text for every flying glyph on every frame
 * was the effect's main cost; a bitmap copy is a fraction of it.
 */
const sprites = new Map<string, HTMLCanvasElement>();
const MAX_SPRITES = 400;

function glyphSprite(
  char: string,
  font: string,
  fontPx: number,
  color: string,
  dpr: number,
): HTMLCanvasElement | null {
  const key = `${font}|${color}|${String(dpr)}|${char}`;
  const cached = sprites.get(key);
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.font = font;
  const width = Math.ceil(context.measureText(char).width + fontPx * 0.4);
  const height = Math.ceil(fontPx * 1.6);
  canvas.width = Math.max(1, Math.ceil(width * dpr));
  canvas.height = Math.max(1, Math.ceil(height * dpr));
  context.scale(dpr, dpr);
  context.font = font;
  context.fillStyle = color;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(char, width / 2, height / 2);
  if (sprites.size >= MAX_SPRITES) sprites.clear();
  sprites.set(key, canvas);
  return canvas;
}

function drawGlyph(context: CanvasRenderingContext2D, glyph: Glyph, dpr: number) {
  const t = clamp01(glyph.age / glyph.duration);
  const toward = glyph.toward && { x: glyph.toward.x - glyph.cx, y: glyph.toward.y - glyph.cy };
  const frame = glyphFrame(glyph.effect, t, glyph.intensity, glyph.height, toward);
  if (frame.alpha <= 0.01 || frame.scaleY <= 0.01 || frame.scaleX <= 0.01) return;
  const pivotY = frame.anchorBottom ? glyph.height * 0.4 : 0;
  context.save();
  context.translate(glyph.cx + frame.dx, glyph.cy + frame.dy + pivotY);
  if (frame.rotate) context.rotate(frame.rotate);
  context.scale(frame.scaleX, frame.scaleY);
  context.globalAlpha = Math.max(0, frame.alpha * glyph.alpha);
  if (frame.blur) context.filter = `blur(${frame.blur.toFixed(1)}px)`;
  if (glyph.effect === "glitch") {
    context.font = glyph.font;
    drawGlitch(context, glyph, t, pivotY);
  } else {
    // Gentle effects leave in the accent colour, so the fade reads as a soft highlight.
    const sprite = glyphSprite(
      glyph.char,
      glyph.font,
      glyph.fontPx,
      glyph.effect === "fade" ? glyph.accent : glyph.color,
      dpr,
    );
    if (sprite) {
      const w = sprite.width / dpr;
      const h = sprite.height / dpr;
      const stamp = (x: number, y: number) => {
        context.drawImage(sprite, x - w / 2, y - h / 2, w, h);
      };
      if (glyph.effect === "fly-away") {
        // A short motion trail behind it.
        const alpha = context.globalAlpha;
        for (let i = 1; i <= 2; i++) {
          context.globalAlpha = alpha * 0.25 * (3 - i);
          stamp(-i * glyph.height * 0.25 * t, i * 0.05 * glyph.height * t - pivotY);
        }
        context.globalAlpha = alpha;
      }
      stamp(0, -pivotY);
    }
  }
  context.restore();
}

/** Glitch: the glyph torn into offset slices with red and cyan channel ghosts. */
function drawGlitch(context: CanvasRenderingContext2D, glyph: Glyph, t: number, pivotY: number) {
  const em = glyph.height;
  // A new tear about every 40 ms, the same for this glyph however fast the screen draws.
  const rand = random(glyph.seed * 31 + Math.floor((t * glyph.duration) / 0.04));
  const spread = em * 0.25 * (0.4 + glyph.intensity);
  const alpha = context.globalAlpha;
  for (let slice = 0; slice < 3; slice++) {
    const top = -em / 2 + (em / 3) * slice;
    const shift = (rand() - 0.5) * spread * (0.3 + t);
    context.save();
    context.beginPath();
    context.rect(-glyph.width * 2, top, glyph.width * 4, em / 3 + 0.5);
    context.clip();
    context.globalAlpha = alpha * 0.6;
    context.fillStyle = "#ff2a6d";
    context.fillText(glyph.char, shift - 2, -pivotY);
    context.fillStyle = "#05d9e8";
    context.fillText(glyph.char, shift + 2, -pivotY);
    context.globalAlpha = alpha;
    context.fillStyle = glyph.color;
    context.fillText(glyph.char, shift, -pivotY);
    context.restore();
  }
}

// --- On the text itself ----------------------------------------------------------------------

/** How long the typed character takes to settle back in under its effect, in ms. */
export const SETTLE_MS = 300;

/** Element animations in flight, per element and kind: a new one replaces, never stacks. */
const running = new WeakMap<HTMLElement, Map<string, Animation>>();

export function animateElement(
  element: HTMLElement,
  kind: string,
  keyframes: Keyframe[],
  options: KeyframeAnimationOptions,
) {
  if (typeof element.animate !== "function") return;
  let mine = running.get(element);
  if (!mine) {
    mine = new Map();
    running.set(element, mine);
  }
  mine.get(kind)?.cancel();
  const animation = element.animate(keyframes, options);
  mine.set(kind, animation);
  animation.onfinish = () => {
    if (mine.get(kind) === animation) mine.delete(kind);
  };
}

/** Keystroke motion on the text: transforms by GSAP, which gives inline characters a box. */
function keystrokeMotion(
  element: HTMLElement,
  keystroke: KeystrokeEffect,
  k: number,
  pace: number,
) {
  const fontPx = parseFloat(getComputedStyle(element).fontSize) || 24;
  const reset = { clearProps: "display,transform", overwrite: true } as const;
  if (keystroke === "bounce") {
    gsap.fromTo(
      element,
      { display: "inline-block", y: -fontPx * (0.12 + 0.25 * k) },
      { y: 0, duration: 0.5 / pace, ease: "bounce.out", ...reset },
    );
  } else if (keystroke === "wave") {
    // The wave runs on through the next few characters of the word.
    const targets = [element];
    let next = element.nextElementSibling;
    while (next instanceof HTMLElement && targets.length < 4) {
      targets.push(next);
      next = next.nextElementSibling;
    }
    gsap.fromTo(
      targets,
      { display: "inline-block", y: 0 },
      {
        y: -fontPx * (0.08 + 0.18 * k),
        duration: 0.13 / pace,
        yoyo: true,
        repeat: 1,
        stagger: 0.045 / pace,
        ease: "sine.inOut",
        ...reset,
      },
    );
  } else if (keystroke === "impact") {
    gsap.fromTo(
      element,
      { display: "inline-block", scaleX: 1 + 0.35 * k, scaleY: 1 - 0.3 * k },
      { scaleX: 1, scaleY: 1, duration: 0.45 / pace, ease: "elastic.out(1, 0.35)", ...reset },
    );
  } else if (keystroke === "glow") {
    const accent =
      getComputedStyle(element).getPropertyValue("--tl-accent").trim() || "currentColor";
    animateElement(
      element,
      "glow",
      [
        { textShadow: `0 0 ${String(0.2 + k * 0.6)}em ${accent}`, color: accent },
        { textShadow: "0 0 0 transparent" },
      ],
      { duration: 520 / pace, easing: "ease-out" },
    );
  }
}

export interface TypedCharEffects {
  engine: EffectsEngine;
  mode: EffectMode;
  settings: EffectSettings;
  /** Typed-character index (random mode). */
  index: number;
  /** The caret's new target, for effects that head towards it. */
  toward?: HTMLElement | null;
}

/**
 * Plays the effects for one correctly typed character: its disappearance on the canvas, the
 * character settling back in, and the keystroke motion (pop excepted: the typing surface
 * plays it with its motion preset). Everything starts on the next frame, together. Used by
 * the test and by the settings previews, so a preview shows exactly what typing does.
 */
export function playTypedChar(element: HTMLElement, options: TypedCharEffects): void {
  const { engine, mode, settings } = options;
  if (mode === "off") return;
  const gentle = mode === "gentle";
  const effect = gentle ? "fade" : pickEffect(effectChoice(settings), options.index);
  const keystroke = gentle ? "none" : settings.keystrokeEffect;
  const pace = settings.typingEffectSpeed / 100;
  const k = settings.typingEffectIntensity / 100;
  engine.queue({
    element,
    effect,
    settings,
    toward: options.toward ?? null,
    ring: keystroke === "impact",
    onSpawn: () => {
      if (!gentle) {
        // The character leaves on the canvas while the typed one fades back in underneath.
        animateElement(element, "settle", [{ opacity: 0 }, { opacity: 1 }], {
          duration: SETTLE_MS / pace,
          easing: "ease-in",
        });
      }
      if (keystroke !== "none") keystrokeMotion(element, keystroke, k, pace);
    },
  });
}

/** A rival's effect where their caret passed: lighter, in their colour, no keystroke motion. */
export function playRivalChar(
  engine: EffectsEngine,
  element: HTMLElement,
  choice: RaceEffect,
  index: number,
  color: string | undefined,
  settings: EffectSettings,
  mode: EffectMode,
): void {
  if (choice === "none" || mode === "off") return;
  engine.queue({
    element,
    effect: mode === "gentle" ? "fade" : pickEffect(choice, index),
    settings: { ...settings, particleDensity: settings.particleDensity / 2 },
    color,
    alpha: 0.55,
  });
}
