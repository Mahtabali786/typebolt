/**
 * Celebration colours from the theme's accent (`--tl-accent`): the accent itself, lighter
 * and deeper shades of it, and two neighbouring hues for variety, so confetti, sparks and
 * fireworks always match the theme.
 */
export interface AccentPalette {
  accent: string;
  /** Lighter shades: 35%, 65% and 85% of the way to white. */
  light: string;
  lighter: string;
  palest: string;
  /** A deeper shade (20% towards black). */
  deep: string;
  /** The accent's hue turned a little either way. */
  warm: string;
  cool: string;
  white: string;
}

const FALLBACK = "#60a5fa";

type Rgb = readonly [number, number, number];

function parseHex(value: string): Rgb | null {
  const hex = value.trim().replace(/^#/, "");
  const full =
    hex.length === 3 || hex.length === 4
      ? hex.slice(0, 3).replace(/./g, (digit) => digit + digit)
      : hex.slice(0, 6);
  if (!/^[0-9a-f]{6}$/i.test(full)) return null;
  return [0, 2, 4].map((at) => parseInt(full.slice(at, at + 2), 16)) as unknown as Rgb;
}

/** Any CSS colour as RGB: hex directly, anything else through a canvas (which normalises it). */
function toRgb(value: string): Rgb {
  const hex = parseHex(value);
  if (hex) return hex;
  if (typeof document !== "undefined") {
    const context = document.createElement("canvas").getContext("2d");
    if (context) {
      context.fillStyle = FALLBACK;
      context.fillStyle = value;
      const normalised = parseHex(context.fillStyle);
      if (normalised) return normalised;
    }
  }
  return [96, 165, 250];
}

const toHex = (rgb: Rgb) =>
  `#${rgb
    .map((part) =>
      Math.round(Math.min(255, Math.max(0, part)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;

const mix = (from: Rgb, to: Rgb, amount: number): Rgb =>
  from.map((part, index) => part + ((to[index] ?? part) - part) * amount) as unknown as Rgb;

/** The colour with its hue turned by `degrees` (lightness and saturation kept). */
function turn(rgb: Rgb, degrees: number): Rgb {
  const [r, g, b] = rgb.map((part) => part / 255) as unknown as Rgb;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lightness = (max + min) / 2;
  const chroma = max - min;
  if (chroma === 0) return rgb;
  const saturation = chroma / (1 - Math.abs(2 * lightness - 1));
  let hue =
    max === r ? ((g - b) / chroma) % 6 : max === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4;
  hue = (((hue * 60 + degrees) % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lightness - c / 2;
  const [r1, g1, b1] =
    hue < 60
      ? [c, x, 0]
      : hue < 120
        ? [x, c, 0]
        : hue < 180
          ? [0, c, x]
          : hue < 240
            ? [0, x, c]
            : hue < 300
              ? [x, 0, c]
              : [c, 0, x];
  return [(r1 + m) * 255, (g1 + m) * 255, (b1 + m) * 255];
}

const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [0, 0, 0];

/** The palette for an accent colour (any CSS colour; hex in every theme). */
export function paletteFor(accentColour: string): AccentPalette {
  const accent = toRgb(accentColour);
  return {
    accent: toHex(accent),
    light: toHex(mix(accent, WHITE, 0.35)),
    lighter: toHex(mix(accent, WHITE, 0.65)),
    palest: toHex(mix(accent, WHITE, 0.85)),
    deep: toHex(mix(accent, BLACK, 0.2)),
    warm: toHex(turn(accent, -22)),
    cool: toHex(turn(accent, 22)),
    white: "#ffffff",
  };
}

/** The palette of the theme in force where `element` is (the page's theme by default). */
export function accentPalette(element?: Element | null): AccentPalette {
  if (typeof window === "undefined") return paletteFor(FALLBACK);
  const from = element ?? document.documentElement;
  const value = getComputedStyle(from).getPropertyValue("--tl-accent").trim();
  return paletteFor(value || FALLBACK);
}
