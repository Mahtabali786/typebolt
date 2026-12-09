import type { BackgroundScene, VisualEffect } from "@typinglab/shared";

/** Background scenes as the settings list them, grouped, with the few that need a canvas. */
export const SCENE_INFO: Record<
  BackgroundScene,
  { label: string; group: "Atmosphere" | "Nature" | "Pattern" | "Light" | "Digital" }
> = {
  none: { label: "None", group: "Atmosphere" },
  "gradient-orbs": { label: "Gradient orbs", group: "Atmosphere" },
  "mesh-gradient": { label: "Mesh gradient", group: "Atmosphere" },
  aurora: { label: "Aurora", group: "Atmosphere" },
  "liquid-waves": { label: "Liquid waves", group: "Atmosphere" },
  glass: { label: "Glass atmosphere", group: "Atmosphere" },
  smoke: { label: "Smoke", group: "Atmosphere" },
  "film-grain": { label: "Film grain", group: "Atmosphere" },
  snowfall: { label: "Snowfall", group: "Nature" },
  rainfall: { label: "Rainfall", group: "Nature" },
  fireflies: { label: "Fireflies", group: "Nature" },
  starfield: { label: "Starfield", group: "Nature" },
  galaxy: { label: "Galaxy", group: "Nature" },
  particles: { label: "Floating particles", group: "Nature" },
  bokeh: { label: "Bokeh lights", group: "Light" },
  spotlight: { label: "Spotlight", group: "Light" },
  holographic: { label: "Holographic", group: "Light" },
  "energy-field": { label: "Energy field", group: "Light" },
  "neon-trails": { label: "Neon trails", group: "Light" },
  "engineering-grid": { label: "Engineering grid", group: "Pattern" },
  "perspective-grid": { label: "Perspective grid", group: "Pattern" },
  "dot-matrix": { label: "Dot matrix", group: "Pattern" },
  "hex-grid": { label: "Hexagonal grid", group: "Pattern" },
  "wireframe-mesh": { label: "Wireframe mesh", group: "Pattern" },
  topographic: { label: "Topographic lines", group: "Pattern" },
  "concentric-rings": { label: "Concentric rings", group: "Pattern" },
  "floating-geometry": { label: "Floating geometry", group: "Pattern" },
  "circuit-board": { label: "Circuit board", group: "Digital" },
  "digital-rain": { label: "Digital rain", group: "Digital" },
  "retro-pixels": { label: "Retro pixels", group: "Digital" },
  "digital-dust": { label: "Digital dust", group: "Digital" },
};

/** Scenes drawn on a canvas (they fall back to a CSS version on low-powered devices). */
export const CANVAS_SCENES: ReadonlySet<BackgroundScene> = new Set(["digital-rain", "neon-trails"]);

export const EFFECT_INFO: Record<VisualEffect, { label: string; hint: string }> = {
  "cursor-glow": { label: "Cursor glow", hint: "A soft light under the pointer." },
  "mouse-spotlight": { label: "Spotlight", hint: "A wide light that follows the pointer." },
  parallax: { label: "Parallax", hint: "The background shifts gently with the pointer." },
  "grid-pulse": { label: "Grid pulse", hint: "A faint grid pulses out from the centre." },
  "particle-connections": {
    label: "Particle connections",
    hint: "Drifting points joined by fine lines, drawn towards the pointer.",
  },
  "gradient-breathing": { label: "Breathing", hint: "The background slowly brightens and dims." },
  "light-sweep": { label: "Light sweep", hint: "A band of light crosses now and then." },
  "ambient-shimmer": { label: "Shimmer", hint: "A slow sheen moving across." },
  ripples: { label: "Ripples", hint: "A ring where you click." },
  "edge-glow": { label: "Edge glow", hint: "A soft accent glow at the screen's edges." },
  "interactive-waves": {
    label: "Waves",
    hint: "Lines along the bottom that rise near the pointer.",
  },
};

/** Deterministic pseudo-random in [0, 1) from an index: the same scene on every render. */
export function seeded(index: number, salt = 0): number {
  let h = Math.imul((index + 1) ^ Math.imul(salt + 7, 0x9e3779b1), 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** How many elements a scene draws: its base count scaled by density, halved on weak devices. */
export function sceneCount(base: number, density: number, lowPower: boolean): number {
  const count = Math.round((base * Math.max(0, density)) / 100);
  return lowPower ? Math.floor(count / 2) : count;
}
