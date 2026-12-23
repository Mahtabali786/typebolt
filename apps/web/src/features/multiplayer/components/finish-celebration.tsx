"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { accentPalette, type AccentPalette } from "@/lib/accent-palette";
import { cx } from "@/lib/cx";

/**
 * The finish celebrations, one level per podium place, each more intense than the last:
 * - Level 1, 3rd: a clean burst of golden and white particles from the medal, an expanding
 *   glowing ring and a few sparkles;
 * - Level 2, 2nd: a blue and purple energy explosion: neon flash, expanding energy waves,
 *   lightning and electric sparks, and a glowing badge that scales into view;
 * - Level 3, 1st: the grand one: golden fireworks, falling confetti, glowing motes rising,
 *   and a dramatic trophy reveal with light rays;
 * - any other finish: no particles, a ring that draws itself around the place.
 * The scores count up on all three. Everything runs once for a few seconds on one canvas
 * and can be skipped (the Skip button or Esc). With motion off or a reduced-motion request
 * there are no particles, the badge simply appears and the scores are shown as they are.
 */

type Kind = "gold" | "silver" | "bronze" | "finish";

export function celebrationKind(place: number | null): Kind | null {
  if (place === null) return null;
  if (place === 1) return "gold";
  if (place === 2) return "silver";
  if (place === 3) return "bronze";
  return "finish";
}

/** Fired when the player skips the celebration: everything jumps to its end. */
const SKIP_EVENT = "tl-celebration-skip";
const skipCelebration = () => {
  document.documentElement.setAttribute("data-cel-skipped", "");
  window.dispatchEvent(new Event(SKIP_EVENT));
};

// --- Particles -----------------------------------------------------------------------------

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  /** Seconds this particle lives. */
  ttl: number;
  size: number;
  color: string;
  shape: "dot" | "rect" | "star";
  spin: number;
  angle: number;
  gravity: number;
  drag: number;
  /** Drawn additively, so overlapping light glows. */
  glow?: boolean;
  /** Electric: its brightness flickers. */
  flicker?: boolean;
  /** Fireworks: a rocket explodes into a burst when it dies. */
  burst?: readonly string[];
  /** Previous position, for short trails. */
  px: number;
  py: number;
}

/** An expanding ring of light from the medal. */
interface Wave {
  at: number;
  duration: number;
  radius: number;
  width: number;
  color: string;
}

/** A lightning bolt from the medal outwards, shown for a blink. */
interface Bolt {
  at: number;
  points: readonly (readonly [number, number])[];
  color: string;
}

/**
 * Each level's colours, all from the theme's accent (see `accentPalette`): level 3 its full
 * range, level 1 the accent and white, level 2 the accent's neighbouring hues as energy.
 */
function palettesFor(c: AccentPalette) {
  return {
    gold: [c.accent, c.light, c.lighter, c.deep, c.light],
    bronze: [c.accent, c.light, c.white, c.palest, c.lighter],
    silver: [c.warm, c.accent, c.cool, c.light, c.palest],
  } as const;
}

const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)] as T;
const between = (low: number, high: number) => low + Math.random() * (high - low);

function particle(partial: Partial<Particle> & Pick<Particle, "x" | "y" | "color">): Particle {
  return {
    vx: 0,
    vy: 0,
    life: 0,
    ttl: 2,
    size: 4,
    shape: "dot",
    spin: 0,
    angle: Math.random() * Math.PI * 2,
    gravity: 300,
    drag: 0.6,
    px: partial.x,
    py: partial.y,
    ...partial,
  };
}

interface Stage {
  w: number;
  h: number;
  /** Where the medal is: bursts start there. */
  ox: number;
  oy: number;
  /** Fewer particles on small screens (0.4–1). */
  k: number;
}

/** A burst of `count` particles from the medal, in every direction. */
function radial(
  stage: Stage,
  count: number,
  speed: readonly [number, number],
  make: (angle: number) => Partial<Particle> & Pick<Particle, "color">,
): Particle[] {
  return Array.from({ length: Math.round(count * stage.k) }, () => {
    const angle = Math.random() * Math.PI * 2;
    const velocity = between(speed[0], speed[1]);
    return particle({
      x: stage.ox,
      y: stage.oy,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity,
      ...make(angle),
    });
  });
}

/** A jagged bolt from the medal outwards. */
function bolt(stage: Stage, at: number, color: string): Bolt {
  const angle = Math.random() * Math.PI * 2;
  const length = between(110, 260) * Math.max(0.6, stage.k);
  const points: [number, number][] = [[stage.ox, stage.oy]];
  for (let step = 1; step <= 8; step += 1) {
    const along = (length * step) / 8;
    const jitter = step === 8 ? 0 : between(-18, 18);
    points.push([
      stage.ox + Math.cos(angle) * along - Math.sin(angle) * jitter,
      stage.oy + Math.sin(angle) * along + Math.cos(angle) * jitter,
    ]);
  }
  return { at, points, color };
}

/** Everything a celebration starts at time `t` (seconds), given the last step `dt`. */
function emit(
  kind: Exclude<Kind, "finish">,
  t: number,
  dt: number,
  stage: Stage,
  c: AccentPalette,
) {
  const particles: Particle[] = [];
  const waves: Wave[] = [];
  const bolts: Bolt[] = [];
  const palette = palettesFor(c)[kind];
  const { w, h, k } = stage;
  const reach = Math.min(w, h);
  const once = (at: number) => t - dt < at && t >= at;
  const rate = (perSecond: number) => {
    const expected = perSecond * k * dt;
    return Math.floor(expected) + (Math.random() < expected % 1 ? 1 : 0);
  };

  if (kind === "bronze") {
    // Level 1: one elegant burst, a glowing ring, then a few sparkles around the medal.
    if (once(0)) {
      waves.push({ at: 0, duration: 0.9, radius: reach * 0.28, width: 3, color: c.light });
      particles.push(
        ...radial(stage, 90, [160, 460], () => ({
          ttl: between(0.8, 1.4),
          size: between(1.8, 3.2),
          color: pick(palette),
          gravity: 50,
          drag: 2,
          glow: true,
        })),
        ...radial(stage, 18, [90, 260], () => ({
          ttl: between(1, 1.6),
          size: between(4, 7),
          color: pick([c.white, c.lighter]),
          shape: "star",
          spin: between(-3, 3),
          gravity: 30,
          drag: 2.2,
        })),
      );
    }
    if (t > 0.15 && t < 1.5) {
      for (let index = rate(26); index > 0; index -= 1) {
        const angle = Math.random() * Math.PI * 2;
        const distance = between(40, 170);
        particles.push(
          particle({
            x: stage.ox + Math.cos(angle) * distance,
            y: stage.oy + Math.sin(angle) * distance,
            vy: -between(10, 40),
            ttl: between(0.5, 0.9),
            size: between(3, 5.5),
            color: pick([c.white, c.palest, c.lighter]),
            shape: "star",
            spin: between(-2, 2),
            gravity: 0,
            drag: 1,
          }),
        );
      }
    }
  } else if (kind === "silver") {
    // Level 2: energy waves one after another, lightning and electric sparks.
    for (const [at, color] of [
      [0, c.warm],
      [0.16, c.cool],
      [0.34, c.light],
      [0.7, c.accent],
    ] as const) {
      if (once(at)) {
        waves.push({ at, duration: 1.1, radius: reach * 0.46, width: 5, color });
      }
    }
    for (const at of [0.02, 0.14, 0.3, 0.48, 0.72, 1]) {
      if (once(at)) {
        for (let index = 0; index < 3; index += 1) {
          bolts.push(bolt(stage, at, pick([c.lighter, c.palest, c.white])));
        }
      }
    }
    if (once(0)) {
      particles.push(
        ...radial(stage, 160, [260, 680], () => ({
          ttl: between(0.5, 1),
          size: between(1.6, 2.8),
          color: pick(palette),
          gravity: 0,
          drag: 2.4,
          glow: true,
          flicker: true,
        })),
      );
    }
    if (t > 0.2 && t < 1.7) {
      for (let index = rate(45); index > 0; index -= 1) {
        particles.push(
          ...radial({ ...stage, k: 1 }, 1, [120, 340], () => ({
            ttl: between(0.4, 0.8),
            size: between(1.4, 2.4),
            color: pick(palette),
            gravity: 0,
            drag: 2,
            glow: true,
            flicker: true,
          })),
        );
      }
    }
  } else {
    // Level 3: a golden flash and ring, fireworks, confetti, and glowing motes rising.
    if (once(0)) {
      waves.push({ at: 0, duration: 1, radius: reach * 0.36, width: 4, color: c.light });
      particles.push(
        ...radial(stage, 110, [200, 560], () => ({
          ttl: between(0.9, 1.5),
          size: between(2, 3.4),
          color: pick(palette),
          gravity: 80,
          drag: 1.8,
          glow: true,
        })),
      );
    }
    for (const [launch, xRatio] of [
      [0.25, 0.22],
      [0.6, 0.76],
      [1, 0.5],
      [1.45, 0.14],
      [1.8, 0.86],
      [2.3, 0.38],
      [2.8, 0.64],
    ] as const) {
      if (once(launch)) {
        particles.push(
          particle({
            x: w * xRatio,
            y: h + 10,
            vx: between(-40, 40),
            vy: -between(h * 0.95, h * 1.2),
            ttl: between(0.85, 1.05),
            size: 2.5,
            color: c.palest,
            gravity: 420,
            drag: 0.2,
            burst: palette,
          }),
        );
      }
    }
    if (t < 2.8) {
      for (let index = rate(70); index > 0; index -= 1) {
        particles.push(
          particle({
            x: between(0, w),
            y: -12,
            vx: between(-60, 60),
            vy: between(60, 160),
            ttl: between(3, 4.5),
            size: between(5, 9),
            color: pick([...palette, c.white, c.deep]),
            shape: "rect",
            spin: between(-8, 8),
            gravity: 120,
            drag: 1.2,
          }),
        );
      }
    }
    if (t < 3.6) {
      for (let index = rate(22); index > 0; index -= 1) {
        particles.push(
          particle({
            x: between(0, w),
            y: h + 6,
            vx: between(-12, 12),
            vy: -between(50, 110),
            ttl: between(2.2, 3.4),
            size: between(1.8, 3.6),
            color: pick([c.lighter, c.palest, c.accent]),
            gravity: -10,
            drag: 0.3,
            glow: true,
          }),
        );
      }
    }
  }
  return { particles, waves, bolts };
}

function explode(rocket: Particle): Particle[] {
  const palette = rocket.burst ?? [rocket.color];
  const count = 70;
  return Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * Math.PI * 2 + between(-0.05, 0.05);
    const speed = between(140, 300);
    return particle({
      x: rocket.x,
      y: rocket.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      ttl: between(1, 1.6),
      size: between(1.8, 3),
      color: pick(palette),
      gravity: 160,
      drag: 1.6,
      glow: true,
    });
  });
}

function drawStar(context: CanvasRenderingContext2D, size: number) {
  context.beginPath();
  for (let point = 0; point < 8; point += 1) {
    const radius = point % 2 === 0 ? size : size * 0.32;
    const angle = (point / 8) * Math.PI * 2;
    context.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  context.closePath();
  context.fill();
}

/** Seconds each celebration emits (the last particles then fade out). */
const DURATION = { gold: 4.4, silver: 2.2, bronze: 1.6 } as const;
/** The neon flash of level 2 and the golden flash of level 3. */
const FLASH = { gold: ["255, 214, 102", 0.18], silver: ["138, 92, 255", 0.26] } as const;
const BOLT_SECONDS = 0.14;

function medalCentre(): { x: number; y: number } | null {
  const medal = document.querySelector("[data-celebration-origin]");
  if (!medal) return null;
  const box = medal.getBoundingClientRect();
  // Off screen: the burst starts from the top of the screen's middle instead.
  if (box.bottom < 0 || box.top > window.innerHeight) return null;
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

/** Runs the celebration on the canvas; `onDone` when it has fully played or been skipped. */
function useParticles(kind: Kind | null, enabled: boolean, onDone: () => void) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const done = useRef(onDone);
  useLayoutEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    const element = canvas.current;
    if (!element || !enabled || !kind || kind === "finish") return;
    const context = element.getContext("2d");
    if (!context) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const stage: Stage = { w: 0, h: 0, ox: 0, oy: 0, k: 1 };
    // The theme's accent where the result is shown (the page's theme otherwise).
    const colors = accentPalette(document.querySelector("[data-celebration-origin]") ?? element);
    const resize = () => {
      stage.w = window.innerWidth;
      stage.h = window.innerHeight;
      stage.k = Math.min(1, Math.max(0.4, (stage.w * stage.h) / (1440 * 900)));
      const centre = medalCentre() ?? { x: stage.w / 2, y: stage.h * 0.3 };
      stage.ox = centre.x;
      stage.oy = centre.y;
      element.width = Math.round(stage.w * ratio);
      element.height = Math.round(stage.h * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);
    // The race was typed lower down the page: bring the medal into view for its moment.
    document
      .querySelector("[data-celebration-origin]")
      ?.scrollIntoView({ behavior: "smooth", block: "center" });

    let particles: Particle[] = [];
    let waves: Wave[] = [];
    let bolts: Bolt[] = [];
    let frame = 0;
    let previous = performance.now();
    const opened = previous;
    // The clock starts once the medal is on screen (or after a moment, whatever happens).
    let started: number | null = null;
    const stop = () => {
      cancelAnimationFrame(frame);
      context.clearRect(0, 0, stage.w, stage.h);
      done.current();
    };
    const step = (now: number) => {
      // A hidden tab pauses rAF; never simulate a huge jump when it comes back.
      const dt = Math.min(0.05, (now - previous) / 1000);
      previous = now;
      // Follow the medal while the page scrolls to it: new bursts and rings start there.
      const centre = medalCentre();
      if (centre) {
        stage.ox = centre.x;
        stage.oy = centre.y;
      }
      if (started === null) {
        if (!centre && now - opened < 800) {
          frame = requestAnimationFrame(step);
          return;
        }
        started = now;
      }
      const t = (now - started) / 1000;
      if (t < DURATION[kind]) {
        const born = emit(kind, t, dt, stage, colors);
        particles.push(...born.particles);
        waves.push(...born.waves);
        bolts.push(...born.bolts);
      }

      const next: Particle[] = [];
      for (const item of particles) {
        item.px = item.x;
        item.py = item.y;
        item.life += dt;
        item.vx -= item.vx * item.drag * dt;
        item.vy += item.gravity * dt - item.vy * item.drag * dt;
        item.x += item.vx * dt;
        item.y += item.vy * dt;
        item.angle += item.spin * dt;
        if (item.life < item.ttl) next.push(item);
        else if (item.burst) next.push(...explode(item));
      }
      particles = next;
      waves = waves.filter((wave) => t - wave.at < wave.duration);
      bolts = bolts.filter((line) => t - line.at < BOLT_SECONDS);

      const { w, h, ox, oy } = stage;
      context.clearRect(0, 0, w, h);
      // The flash: a soft light from the medal over the whole screen, gone in a moment.
      if (kind !== "bronze" && t < 0.3) {
        const [rgb, strength] = FLASH[kind];
        const light = context.createRadialGradient(ox, oy, 0, ox, oy, Math.max(w, h) * 0.7);
        light.addColorStop(0, `rgba(${rgb}, ${String(strength * (1 - t / 0.3))})`);
        light.addColorStop(1, `rgba(${rgb}, 0)`);
        context.fillStyle = light;
        context.fillRect(0, 0, w, h);
      }
      context.globalCompositeOperation = "lighter";
      for (const wave of waves) {
        const progress = (t - wave.at) / wave.duration;
        const eased = 1 - (1 - progress) ** 3;
        const radius = 24 + eased * wave.radius;
        context.strokeStyle = wave.color;
        // A wide faint halo under a thin bright line: a glowing ring without blur filters.
        for (const [width, alpha] of [
          [wave.width * 4, 0.12],
          [wave.width, 0.7],
        ] as const) {
          context.globalAlpha = alpha * (1 - progress);
          context.lineWidth = width * (1 - progress * 0.6);
          context.beginPath();
          context.arc(ox, oy, radius, 0, Math.PI * 2);
          context.stroke();
        }
      }
      for (const line of bolts) {
        const fade = 1 - (t - line.at) / BOLT_SECONDS;
        context.lineJoin = "round";
        for (const [width, color, alpha] of [
          [6, line.color, 0.25],
          [1.6, "#ffffff", 0.95],
        ] as const) {
          context.globalAlpha = alpha * fade;
          context.strokeStyle = color;
          context.lineWidth = width;
          context.beginPath();
          for (const [x, y] of line.points) context.lineTo(x, y);
          context.stroke();
        }
      }
      for (const item of particles) {
        const fade = Math.max(0, Math.min(1, (item.ttl - item.life) / 0.6));
        const flicker = item.flicker ? 0.45 + Math.random() * 0.55 : 1;
        context.globalCompositeOperation = item.glow ? "lighter" : "source-over";
        context.globalAlpha = fade * flicker;
        context.fillStyle = item.color;
        if (item.shape === "dot") {
          // Moving sparks leave a short streak.
          context.strokeStyle = item.color;
          context.lineWidth = item.size;
          context.lineCap = "round";
          context.beginPath();
          context.moveTo(item.px, item.py);
          context.lineTo(item.x, item.y);
          context.stroke();
          continue;
        }
        context.save();
        context.translate(item.x, item.y);
        context.rotate(item.angle);
        if (item.shape === "rect") {
          // Confetti flutters: its width swings as it turns.
          context.scale(Math.cos(item.life * 9 + item.spin), 1);
          context.fillRect(-item.size / 2, -item.size / 4, item.size, item.size / 2);
        } else {
          const twinkle = 0.6 + 0.4 * Math.sin(item.life * 14 + item.spin * 5);
          drawStar(context, item.size * twinkle);
        }
        context.restore();
      }
      context.globalAlpha = 1;
      context.globalCompositeOperation = "source-over";

      if (t < DURATION[kind] || particles.length > 0 || waves.length > 0) {
        frame = requestAnimationFrame(step);
      } else stop();
    };
    frame = requestAnimationFrame(step);
    window.addEventListener(SKIP_EVENT, stop);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      window.removeEventListener(SKIP_EVENT, stop);
      context.clearRect(0, 0, stage.w, stage.h);
    };
  }, [kind, enabled]);
  return canvas;
}

/**
 * A score that counts up from zero when the celebration plays (and jumps to its value when
 * it is skipped). Without animation it is simply the value.
 */
export function CountUp({
  value,
  decimals = 0,
  seconds,
  animate,
}: {
  value: number;
  decimals?: number;
  seconds: number;
  animate: boolean;
}) {
  const element = useRef<HTMLSpanElement>(null);
  const text = (shown: number) => shown.toFixed(decimals);
  useLayoutEffect(() => {
    const node = element.current;
    if (!node || !animate) return;
    let frame = 0;
    const started = performance.now();
    const finish = () => {
      cancelAnimationFrame(frame);
      node.textContent = value.toFixed(decimals);
    };
    const tick = (now: number) => {
      const progress = Math.min(1, (now - started) / (seconds * 1000));
      const eased = 1 - (1 - progress) ** 3;
      node.textContent = (value * eased).toFixed(decimals);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    node.textContent = (0).toFixed(decimals);
    frame = requestAnimationFrame(tick);
    window.addEventListener(SKIP_EVENT, finish);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener(SKIP_EVENT, finish);
    };
  }, [value, decimals, seconds, animate]);
  return (
    <span ref={element} className="tabular-nums">
      {text(value)}
    </span>
  );
}

/** How long the scores count up on each level (a podium place), or null: no count. */
export function countSeconds(place: number | null): number | null {
  if (place === 1) return 1.8;
  if (place === 2) return 1.3;
  if (place === 3) return 1;
  return null;
}

// --- Badges --------------------------------------------------------------------------------

function Trophy() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className="size-full drop-shadow-sm">
      <defs>
        <linearGradient id="tl-trophy" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff1b8" />
          <stop offset="0.45" stopColor="var(--tl-gold)" />
          <stop offset="1" stopColor="#b8860b" />
        </linearGradient>
      </defs>
      <path
        d="M18 8h28v10c0 9-5.6 16-14 16S18 27 18 18V8Z"
        fill="url(#tl-trophy)"
        stroke="var(--tl-gold-ink)"
        strokeOpacity="0.35"
        strokeWidth="1.2"
      />
      <path
        d="M18 12H9v4c0 6 4 10 10 10.5M46 12h9v4c0 6-4 10-10 10.5"
        fill="none"
        stroke="var(--tl-gold)"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path d="M28 34h8v8h-8z" fill="var(--tl-gold)" />
      <path d="M21 44h22l2 8H19l2-8Z" fill="url(#tl-trophy)" />
      <rect x="16" y="52" width="32" height="5" rx="1.5" fill="var(--tl-gold-ink)" opacity="0.85" />
      <path
        d="M32 13.5l2.2 4.5 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7L32 13.5Z"
        fill="#fffbe6"
      />
    </svg>
  );
}

function Medal({ tone, place }: { tone: "silver" | "bronze"; place: number }) {
  const fill = tone === "silver" ? "var(--tl-silver)" : "var(--tl-bronze)";
  const ink = tone === "silver" ? "var(--tl-silver-ink)" : "var(--tl-bronze-ink)";
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className="size-full drop-shadow-sm">
      <path d="M20 2h10l6 22h-10L20 2Z" fill="var(--tl-accent)" opacity="0.85" />
      <path d="M44 2H34l-6 22h10l6-22Z" fill="var(--tl-accent)" />
      <circle cx="32" cy="40" r="20" fill={fill} />
      <circle
        cx="32"
        cy="40"
        r="15"
        fill="none"
        stroke="#fff"
        strokeOpacity="0.55"
        strokeWidth="1.5"
      />
      <text
        x="32"
        y="47"
        textAnchor="middle"
        fontSize="20"
        fontWeight="800"
        fill={ink}
        fontFamily="ui-sans-serif, system-ui"
      >
        {place}
      </text>
    </svg>
  );
}

function FinishRing({ place }: { place: number }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className="size-full">
      <circle cx="32" cy="32" r="27" fill="var(--tl-accent-soft)" />
      <circle
        cx="32"
        cy="32"
        r="27"
        fill="none"
        stroke="var(--tl-accent)"
        strokeWidth="3"
        strokeLinecap="round"
        pathLength={1}
        transform="rotate(-90 32 32)"
        className="tl-draw"
      />
      <text
        x="32"
        y="39"
        textAnchor="middle"
        fontSize="20"
        fontWeight="800"
        fill="var(--tl-fg)"
        fontFamily="ui-sans-serif, system-ui"
      >
        {place}
      </text>
    </svg>
  );
}

const REVEAL: Record<Kind, string> = {
  // Level 3: the trophy drops in.
  gold: "animate-[tl-medal-drop_0.9s_cubic-bezier(0.22,1,0.36,1)_both]",
  // Level 2: the badge scales into view out of a blur.
  silver: "animate-[cel-scale-in_0.9s_cubic-bezier(0.22,1,0.36,1)_both]",
  // Level 1: the medal flips in.
  bronze: "animate-[tl-medal-flip_0.8s_cubic-bezier(0.22,1,0.36,1)_both]",
  finish: "animate-[tl-fade-up_0.5s_ease-out_both]",
};

/** The light behind each level's badge: a golden ring, a neon glow, rays of light. */
const AURA: Partial<Record<Kind, string>> = {
  bronze: "cel-aura cel-aura-ring",
  silver: "cel-aura cel-aura-neon",
  gold: "cel-aura cel-aura-rays",
};

/** The place badge in the results header, revealed in the place's own way. */
export function PlaceBadge({ place, animate }: { place: number; animate: boolean }) {
  const kind = celebrationKind(place) ?? "finish";
  const aura = animate ? AURA[kind] : undefined;
  return (
    // The celebration's particles start from here (`data-celebration-origin`).
    // Its own stacking layer: the light behind the badge stays above the header's colour.
    <span data-celebration-origin="" className="relative isolate inline-flex shrink-0">
      {aura && <span aria-hidden="true" className={aura} />}
      <span
        data-celebrate=""
        className={cx(
          "relative inline-flex size-16 overflow-hidden sm:size-[4.5rem]",
          kind === "gold" && "rounded-2xl",
          kind === "silver" && animate && "cel-neon",
          animate && REVEAL[kind],
        )}
      >
        {kind === "gold" ? (
          <Trophy />
        ) : kind === "finish" ? (
          <FinishRing place={place} />
        ) : (
          <Medal tone={kind} place={place} />
        )}
        {animate && kind !== "finish" && (
          // A shine sweeps across the trophy or medal once it has landed.
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-1/3 animate-[tl-shine_0.9s_ease-in-out_0.8s_both] bg-gradient-to-r from-transparent via-white/70 to-transparent"
          />
        )}
      </span>
    </span>
  );
}

/**
 * The particles layer: fixed over the page, never catching clicks, with a Skip button (and
 * Esc) while it plays. It plays once per result.
 */
export function CelebrationCanvas({ place, enabled }: { place: number | null; enabled: boolean }) {
  const kind = celebrationKind(place);
  const plays = enabled && kind !== null && kind !== "finish";
  const [playing, setPlaying] = useState(plays);
  useEffect(() => {
    // A new celebration: the last one's skip no longer applies.
    if (plays) document.documentElement.removeAttribute("data-cel-skipped");
  }, [plays]);
  const canvas = useParticles(kind, enabled, () => {
    setPlaying(false);
  });
  useEffect(() => {
    if (!playing) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") skipCelebration();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [playing]);
  if (!plays) return null;
  return (
    <>
      <canvas
        ref={canvas}
        aria-hidden="true"
        data-testid="finish-celebration"
        data-kind={kind}
        className="pointer-events-none fixed inset-0 z-50 size-full"
      />
      {playing && (
        <button
          type="button"
          onClick={skipCelebration}
          className="fixed right-4 bottom-4 z-[51] rounded-full border border-border bg-surface/85 px-3 py-1.5 text-xs font-medium text-fg-muted shadow-lg backdrop-blur hover:text-fg sm:right-6 sm:bottom-6"
        >
          Skip animation <kbd className="ms-1 text-[10px] opacity-70">Esc</kbd>
        </button>
      )}
    </>
  );
}
