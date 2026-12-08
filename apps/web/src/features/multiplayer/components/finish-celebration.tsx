"use client";

import { useEffect, useRef } from "react";

import { cx } from "@/lib/cx";

/**
 * The finish celebration, different for each place:
 * - 1st: fireworks over a rain of golden confetti, and a trophy that drops in with a shine;
 * - 2nd: silver sparkles drifting up, and a medal that swings in on its ribbon;
 * - 3rd: bronze confetti from both sides, and a badge that flips in;
 * - any other finish: no particles, a ring that draws itself around the place.
 *
 * Particles run on one canvas for a few seconds and then stop; with motion off or a
 * reduced-motion request there are no particles and the badge simply appears.
 */

type Kind = "gold" | "silver" | "bronze" | "finish";

export function celebrationKind(place: number | null): Kind | null {
  if (place === null) return null;
  if (place === 1) return "gold";
  if (place === 2) return "silver";
  if (place === 3) return "bronze";
  return "finish";
}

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
  /** Fireworks: a rocket explodes into a burst when it dies. */
  burst?: readonly string[];
  /** Previous position, for short trails. */
  px: number;
  py: number;
}

const PALETTES = {
  gold: ["#f2c443", "#ffe08a", "#fff4cf", "#e3aa14", "#ffd166"],
  silver: ["#e8edf3", "#c2cad5", "#ffffff", "#a9b2be", "#dbe7ff"],
  bronze: ["#dc8f53", "#c97a3d", "#f0b27a", "#a95f2b", "#ffd0a1"],
} as const;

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

/** Particles to launch at time `t` (seconds) for a celebration, on a w×h screen. */
function emit(kind: Exclude<Kind, "finish">, t: number, dt: number, w: number, h: number) {
  const out: Particle[] = [];
  const palette = PALETTES[kind];
  const rate = (perSecond: number) => {
    const expected = perSecond * dt;
    return Math.floor(expected) + (Math.random() < expected % 1 ? 1 : 0);
  };

  if (kind === "gold") {
    // Rockets at set times, from across the bottom.
    for (const [launch, xRatio] of [
      [0.05, 0.25],
      [0.45, 0.72],
      [0.9, 0.48],
      [1.4, 0.15],
      [1.75, 0.85],
      [2.3, 0.4],
    ] as const) {
      if (t - dt < launch && t >= launch) {
        out.push(
          particle({
            x: w * xRatio,
            y: h + 10,
            vx: between(-40, 40),
            vy: -between(h * 0.95, h * 1.2),
            ttl: between(0.85, 1.05),
            size: 2.5,
            color: "#fff4cf",
            gravity: 420,
            drag: 0.2,
            burst: palette,
          }),
        );
      }
    }
    // Confetti rain for the first two and a half seconds.
    if (t < 2.5) {
      for (let index = rate(70); index > 0; index -= 1) {
        out.push(
          particle({
            x: between(0, w),
            y: -12,
            vx: between(-60, 60),
            vy: between(60, 160),
            ttl: between(3, 4.5),
            size: between(5, 9),
            color: pick(palette),
            shape: "rect",
            spin: between(-8, 8),
            gravity: 120,
            drag: 1.2,
          }),
        );
      }
    }
  } else if (kind === "silver") {
    // Sparkles rising from the lower middle, twinkling as they go.
    if (t < 1.8) {
      for (let index = rate(55); index > 0; index -= 1) {
        out.push(
          particle({
            x: w / 2 + between(-w * 0.3, w * 0.3),
            y: h * between(0.55, 0.85),
            vx: between(-30, 30),
            vy: -between(60, 170),
            ttl: between(1.4, 2.4),
            size: between(3, 7),
            color: pick(palette),
            shape: Math.random() < 0.6 ? "star" : "dot",
            spin: between(-3, 3),
            gravity: -20,
            drag: 0.8,
          }),
        );
      }
    }
  } else if (t < 0.35) {
    // Bronze: two confetti cannons, bottom left and bottom right, aimed inwards.
    for (let index = rate(260); index > 0; index -= 1) {
      const left = index % 2 === 0;
      const angle = left ? between(-1.25, -0.75) : Math.PI + between(0.75, 1.25);
      const speed = between(h * 0.75, h * 1.15);
      out.push(
        particle({
          x: left ? 0 : w,
          y: h * 0.92,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          ttl: between(2.2, 3.2),
          size: between(5, 9),
          color: pick(palette),
          shape: "rect",
          spin: between(-10, 10),
          gravity: 520,
          drag: 1.4,
        }),
      );
    }
  }
  return out;
}

function explode(rocket: Particle): Particle[] {
  const palette = rocket.burst ?? PALETTES.gold;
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

/** Seconds each celebration runs (no new particles after this; the last ones fade out). */
const DURATION = { gold: 4.6, silver: 3.6, bronze: 3.4 } as const;

function useParticles(kind: Kind | null, enabled: boolean) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = canvas.current;
    if (!element || !enabled || !kind || kind === "finish") return;
    const context = element.getContext("2d");
    if (!context) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    let w = 0;
    let h = 0;
    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      element.width = Math.round(w * ratio);
      element.height = Math.round(h * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    let particles: Particle[] = [];
    let frame = 0;
    let previous = performance.now();
    const started = previous;
    const step = (now: number) => {
      // A hidden tab pauses rAF; never simulate a huge jump when it comes back.
      const dt = Math.min(0.05, (now - previous) / 1000);
      previous = now;
      const t = (now - started) / 1000;
      if (t < DURATION[kind]) particles.push(...emit(kind, t, dt, w, h));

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

      context.clearRect(0, 0, w, h);
      for (const item of particles) {
        const fade = Math.min(1, (item.ttl - item.life) / 0.6);
        context.globalAlpha = Math.max(0, fade);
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

      if (t < DURATION[kind] || particles.length > 0) frame = requestAnimationFrame(step);
      else context.clearRect(0, 0, w, h);
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      context.clearRect(0, 0, w, h);
    };
  }, [kind, enabled]);
  return canvas;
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
  gold: "animate-[tl-medal-drop_0.9s_cubic-bezier(0.22,1,0.36,1)_both]",
  silver: "origin-top animate-[tl-medal-swing_1.1s_cubic-bezier(0.34,1.3,0.64,1)_both]",
  bronze: "animate-[tl-medal-flip_0.8s_cubic-bezier(0.22,1,0.36,1)_both]",
  finish: "animate-[tl-fade-up_0.5s_ease-out_both]",
};

/** The place badge in the results header, revealed in the place's own way. */
export function PlaceBadge({ place, animate }: { place: number; animate: boolean }) {
  const kind = celebrationKind(place) ?? "finish";
  return (
    <span
      data-celebrate=""
      className={cx(
        "relative inline-flex size-16 shrink-0 overflow-hidden sm:size-[4.5rem]",
        kind === "gold" && "rounded-2xl",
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
  );
}

/** The particles layer: fixed over the page, never catching clicks. */
export function CelebrationCanvas({ place, enabled }: { place: number | null; enabled: boolean }) {
  const kind = celebrationKind(place);
  const canvas = useParticles(kind, enabled);
  if (!enabled || !kind || kind === "finish") return null;
  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      data-testid="finish-celebration"
      data-kind={kind}
      className="pointer-events-none fixed inset-0 z-50 size-full"
    />
  );
}
