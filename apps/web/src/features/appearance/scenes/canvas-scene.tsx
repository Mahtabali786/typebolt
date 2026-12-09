"use client";

import { pointer, token, trackPointer, useCanvasScene, type CanvasScene } from "../lib/canvas-loop";
import { seeded } from "../lib/scenes";

/**
 * The few effects that need a canvas: digital rain and neon trails (backgrounds), particle
 * connections and interactive waves (pointer effects). Each fades its own trails with
 * `destination-out`, so the canvas stays transparent over the theme. Loaded on demand.
 */

export type CanvasKind =
  "digital-rain" | "neon-trails" | "particle-connections" | "interactive-waves";

interface Props {
  kind: CanvasKind;
  density: number;
  intensity: number;
  still: boolean;
}

const GLYPHS = "01アイウエオカキクケコサシスセソタチツテト23456789ABCDEF";

function fade(context: CanvasRenderingContext2D, width: number, height: number, amount: number) {
  context.globalCompositeOperation = "destination-out";
  context.fillStyle = `rgba(0,0,0,${String(amount)})`;
  context.fillRect(0, 0, width, height);
  context.globalCompositeOperation = "source-over";
}

function digitalRain(canvas: HTMLCanvasElement, { density, intensity }: Props): CanvasScene {
  const fontSize = 15;
  let width = 0;
  let height = 0;
  let drops: number[] = [];
  let colour = token(canvas, "--tl-accent", "#6c8cff");
  let accumulated = 0;
  return {
    resize: (w, h) => {
      width = w;
      height = h;
      const columns = Math.floor(w / (fontSize * 1.4));
      drops = Array.from({ length: columns }, (_, index) => -seeded(index, 3) * (h / fontSize));
      colour = token(canvas, "--tl-accent", "#6c8cff");
    },
    frame: (context, dt) => {
      // Steps at a steady pace whatever the frame rate.
      accumulated += dt;
      if (dt > 0 && accumulated < 0.06) return;
      accumulated = 0;
      fade(context, width, height, 0.12);
      context.font = `${String(fontSize)}px var(--font-mono), monospace`;
      context.fillStyle = colour;
      const share = Math.max(0.15, density / 100);
      drops.forEach((drop, index) => {
        if (seeded(index, 9) > share) return;
        const char = GLYPHS[Math.floor(Math.random() * GLYPHS.length)] ?? "0";
        context.globalAlpha = 0.25 + 0.5 * intensity;
        context.fillText(char, index * fontSize * 1.4, drop * fontSize);
        const next = drop + 1;
        drops[index] = next * fontSize > height && Math.random() > 0.975 ? 0 : next;
      });
      context.globalAlpha = 1;
    },
  };
}

function neonTrails(canvas: HTMLCanvasElement, { density, intensity }: Props): CanvasScene {
  let width = 0;
  let height = 0;
  const count = Math.max(4, Math.round((24 * density) / 100));
  const walkers = Array.from({ length: count }, (_, index) => ({
    x: seeded(index, 1),
    y: seeded(index, 2),
    hue: index % 2,
  }));
  let colours = ["#6c8cff", "#22d3ee"];
  return {
    resize: (w, h) => {
      width = w;
      height = h;
      colours = [
        token(canvas, "--tl-accent", "#6c8cff"),
        token(canvas, "--tl-accent-2", "#22d3ee"),
      ];
    },
    frame: (context, dt, now) => {
      fade(context, width, height, dt === 0 ? 0 : 0.04);
      context.lineWidth = 1.4;
      context.lineCap = "round";
      const t = now / 1000;
      for (const walker of walkers) {
        const px = walker.x * width;
        const py = walker.y * height;
        // A smooth flow field: walkers follow slowly turning currents.
        const angle = Math.sin(walker.x * 3 + t * 0.15) * 2 + Math.cos(walker.y * 4 - t * 0.1) * 2;
        const speed = 0.035 * (dt || 0.016);
        walker.x += Math.cos(angle) * speed;
        walker.y += Math.sin(angle) * speed * (width / Math.max(1, height));
        if (walker.x < 0 || walker.x > 1 || walker.y < 0 || walker.y > 1) {
          walker.x = Math.random();
          walker.y = Math.random();
          continue;
        }
        context.strokeStyle = colours[walker.hue] ?? "#6c8cff";
        context.globalAlpha = 0.18 + 0.4 * intensity;
        context.beginPath();
        context.moveTo(px, py);
        context.lineTo(walker.x * width, walker.y * height);
        context.stroke();
      }
      context.globalAlpha = 1;
    },
  };
}

function particleConnections(
  canvas: HTMLCanvasElement,
  { density, intensity }: Props,
): CanvasScene {
  trackPointer();
  let width = 0;
  let height = 0;
  const count = Math.min(80, Math.max(12, Math.round((70 * density) / 100)));
  const nodes = Array.from({ length: count }, (_, index) => ({
    x: seeded(index, 11),
    y: seeded(index, 12),
    vx: (seeded(index, 13) - 0.5) * 0.02,
    vy: (seeded(index, 14) - 0.5) * 0.02,
  }));
  let colour = "#6c8cff";
  const reach = 130;
  return {
    resize: (w, h) => {
      width = w;
      height = h;
      colour = token(canvas, "--tl-accent", "#6c8cff");
    },
    frame: (context, dt) => {
      context.clearRect(0, 0, width, height);
      const rect = canvas.getBoundingClientRect();
      const mx = pointer.x - rect.left;
      const my = pointer.y - rect.top;
      for (const node of nodes) {
        node.x += node.vx * dt;
        node.y += node.vy * dt;
        if (node.x < 0 || node.x > 1) node.vx *= -1;
        if (node.y < 0 || node.y > 1) node.vy *= -1;
      }
      context.fillStyle = colour;
      context.strokeStyle = colour;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        if (!a) continue;
        const ax = a.x * width;
        const ay = a.y * height;
        // Drawn gently towards the pointer.
        const toPointer = Math.hypot(mx - ax, my - ay);
        const lift = toPointer < 200 ? 1 - toPointer / 200 : 0;
        context.globalAlpha = 0.25 + 0.5 * lift;
        context.beginPath();
        context.arc(ax, ay, 1.6, 0, Math.PI * 2);
        context.fill();
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          if (!b) continue;
          const distance = Math.hypot(ax - b.x * width, ay - b.y * height);
          if (distance > reach) continue;
          context.globalAlpha = (1 - distance / reach) * (0.12 + 0.3 * intensity + 0.3 * lift);
          context.lineWidth = 1;
          context.beginPath();
          context.moveTo(ax, ay);
          context.lineTo(b.x * width, b.y * height);
          context.stroke();
        }
      }
      context.globalAlpha = 1;
    },
  };
}

function interactiveWaves(canvas: HTMLCanvasElement, { intensity }: Props): CanvasScene {
  trackPointer();
  let width = 0;
  let height = 0;
  let colours = ["#6c8cff", "#22d3ee"];
  let swell = 0;
  return {
    resize: (w, h) => {
      width = w;
      height = h;
      colours = [
        token(canvas, "--tl-accent", "#6c8cff"),
        token(canvas, "--tl-accent-2", "#22d3ee"),
      ];
    },
    frame: (context, dt, now) => {
      context.clearRect(0, 0, width, height);
      const rect = canvas.getBoundingClientRect();
      const mx = pointer.x - rect.left;
      const near = pointer.y > rect.top + rect.height * 0.5 ? 1 : 0;
      swell += (near - swell) * Math.min(1, dt * 3);
      const t = now / 1000;
      for (let line = 0; line < 3; line++) {
        context.strokeStyle = colours[line % 2] ?? "#6c8cff";
        context.globalAlpha = 0.12 + 0.25 * intensity;
        context.lineWidth = 1.2;
        context.beginPath();
        for (let x = 0; x <= width; x += 8) {
          const lift = Math.exp(-(((x - mx) / 160) ** 2)) * swell * 26;
          const y =
            height * (0.72 + line * 0.08) +
            Math.sin(x / (140 + line * 40) + t * (0.6 + line * 0.2)) * (8 + line * 3) -
            lift;
          if (x === 0) context.moveTo(x, y);
          else context.lineTo(x, y);
        }
        context.stroke();
      }
      context.globalAlpha = 1;
    },
  };
}

const CREATE: Record<CanvasKind, (canvas: HTMLCanvasElement, props: Props) => CanvasScene> = {
  "digital-rain": digitalRain,
  "neon-trails": neonTrails,
  "particle-connections": particleConnections,
  "interactive-waves": interactiveWaves,
};

export default function CanvasSceneView(props: Props) {
  const ref = useCanvasScene((canvas) => CREATE[props.kind](canvas, props), {
    still: props.still,
    // 30 fps reads as smooth for slow ambient motion and halves the drawing on the page's
    // main thread, which input shares.
    fps: 30,
  });
  return <canvas ref={ref} aria-hidden="true" className="sc-canvas" />;
}
