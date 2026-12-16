import type { TypingDisplay, TypingTheme } from "@typinglab/shared";
import type { CSSProperties } from "react";

/** Labels and swatches for the theme gallery; the palettes themselves are in globals.css. */
export const TYPING_THEME_INFO: Record<
  TypingTheme,
  { label: string; background: string; card: string; accent: string; text: string }
> = {
  app: {
    label: "Site default",
    background: "var(--tl-bg)",
    card: "var(--tl-surface)",
    accent: "var(--tl-accent)",
    text: "var(--tl-fg)",
  },
  ocean: {
    label: "Ocean",
    background: "#e8f2fa",
    card: "#ffffff",
    accent: "#1f7fd1",
    text: "#0c2a43",
  },
  sunset: {
    label: "Sunset",
    background: "#fdf0e6",
    card: "#fffaf5",
    accent: "#d9541e",
    text: "#4a1b0c",
  },
  forest: {
    label: "Forest",
    background: "#ebf3e4",
    card: "#fbfdf8",
    accent: "#2f7d1f",
    text: "#173404",
  },
  mono: {
    label: "Mono",
    background: "#f1efe8",
    card: "#ffffff",
    accent: "#2c2c2a",
    text: "#2c2c2a",
  },
  night: {
    label: "Night",
    background: "#14131f",
    card: "#1d1b2c",
    accent: "#9b8cff",
    text: "#ecebf7",
  },
  contrast: {
    label: "High contrast",
    background: "#000000",
    card: "#0a0a0a",
    accent: "#ffd400",
    text: "#ffffff",
  },
  light: {
    label: "Light",
    background: "#ffffff",
    card: "#f6f7f8",
    accent: "#2563eb",
    text: "#15171c",
  },
  dark: {
    label: "Dark",
    background: "#0c0d0f",
    card: "#141519",
    accent: "#6fa8ff",
    text: "#f1f2f4",
  },
  simple: {
    label: "Simple",
    background: "#26282b",
    card: "#2d3034",
    accent: "#d8b35a",
    text: "#e6e3da",
  },
  paper: {
    label: "Paper",
    background: "#f7f5f0",
    card: "#fffefb",
    accent: "#2b4c7e",
    text: "#1d2433",
  },
  slate: {
    label: "Slate",
    background: "#eef1f5",
    card: "#ffffff",
    accent: "#3a5bd9",
    text: "#18202b",
  },
  sand: {
    label: "Sand",
    background: "#f4efe6",
    card: "#fcf9f3",
    accent: "#0f7a73",
    text: "#2d261c",
  },
  blush: {
    label: "Blush",
    background: "#f8efef",
    card: "#fffafa",
    accent: "#9c2f52",
    text: "#33191f",
  },
  sage: {
    label: "Sage",
    background: "#eef2ec",
    card: "#fbfcfa",
    accent: "#4a6b3f",
    text: "#1e2a1f",
  },
  graphite: {
    label: "Graphite",
    background: "#1c1d20",
    card: "#242529",
    accent: "#e2a23b",
    text: "#e6e6e3",
  },
  midnight: {
    label: "Midnight",
    background: "#0f1524",
    card: "#161d30",
    accent: "#4cc3e8",
    text: "#e4eaf6",
  },
  carbon: {
    label: "Carbon",
    background: "#101112",
    card: "#17181a",
    accent: "#5ad17d",
    text: "#ededec",
  },
  espresso: {
    label: "Espresso",
    background: "#1d1714",
    card: "#261e1a",
    accent: "#d9955a",
    text: "#f1e7df",
  },
  "deep-sea": {
    label: "Deep sea",
    background: "#0c1a1c",
    card: "#122427",
    accent: "#3fd1b5",
    text: "#e0f0ee",
  },
  dusk: {
    label: "Dusk",
    background: "#1a1626",
    card: "#221d31",
    accent: "#f29e6d",
    text: "#ece7f5",
  },
  nebula: {
    label: "Nebula",
    background: "#0e1020",
    card: "#151831",
    accent: "#b18cff",
    text: "#e6e8fb",
  },
  ember: {
    label: "Ember",
    background: "#1a1210",
    card: "#231815",
    accent: "#ff7a45",
    text: "#f4e6df",
  },
  abyss: {
    label: "Abyss",
    background: "#070b12",
    card: "#0d131d",
    accent: "#3fa7ff",
    text: "#dde6f2",
  },
  plum: {
    label: "Plum",
    background: "#1e1220",
    card: "#29192c",
    accent: "#e86fb8",
    text: "#f3e4f1",
  },
  moss: {
    label: "Moss",
    background: "#141a12",
    card: "#1b2318",
    accent: "#9fcf5b",
    text: "#e5ecde",
  },
  cobalt: {
    label: "Cobalt",
    background: "#0b1630",
    card: "#112044",
    accent: "#ffc24b",
    text: "#e3ebfb",
  },
  volcano: {
    label: "Volcano",
    background: "#170d0b",
    card: "#221310",
    accent: "#ff5a3c",
    text: "#f5e2dc",
  },
  "polar-night": {
    label: "Polar night",
    background: "#11161d",
    card: "#181f29",
    accent: "#7fd1e6",
    text: "#e4ebf3",
  },
  lagoon: {
    label: "Lagoon",
    background: "#0a1d22",
    card: "#0f2a31",
    accent: "#2ee6c8",
    text: "#dff3f4",
  },
  rosewood: {
    label: "Rosewood",
    background: "#1c1315",
    card: "#261a1d",
    accent: "#e0897e",
    text: "#f2e4e6",
  },
  storm: {
    label: "Storm",
    background: "#161a20",
    card: "#1e232b",
    accent: "#a3b8ff",
    text: "#e3e7ec",
  },
  copper: {
    label: "Copper",
    background: "#18140f",
    card: "#211b15",
    accent: "#d98c4a",
    text: "#f0e6da",
  },
  jade: {
    label: "Jade",
    background: "#0c1713",
    card: "#12211b",
    accent: "#33c48d",
    text: "#dff0e8",
  },
  orchid: {
    label: "Orchid",
    background: "#17121f",
    card: "#20192b",
    accent: "#c86bff",
    text: "#ece4f6",
  },
  linen: {
    label: "Linen",
    background: "#faf6ef",
    card: "#fffdf8",
    accent: "#a0522d",
    text: "#2a241c",
  },
  mint: {
    label: "Mint",
    background: "#eef8f3",
    card: "#fbfffd",
    accent: "#0e835b",
    text: "#14332a",
  },
  lavender: {
    label: "Lavender",
    background: "#f3f0fb",
    card: "#fdfcff",
    accent: "#6b4fd8",
    text: "#251f3a",
  },
  peach: {
    label: "Peach",
    background: "#fff2ea",
    card: "#fffaf6",
    accent: "#be4d26",
    text: "#3d2116",
  },
  sky: { label: "Sky", background: "#eef6fd", card: "#fbfdff", accent: "#1874d6", text: "#0f2740" },
  lemon: {
    label: "Lemon",
    background: "#fbf8e4",
    card: "#fffef6",
    accent: "#866a00",
    text: "#2e2a0e",
  },
  rose: {
    label: "Rose",
    background: "#fdf0f3",
    card: "#fffafb",
    accent: "#c8325e",
    text: "#3b1520",
  },
  glacier: {
    label: "Glacier",
    background: "#eef4f6",
    card: "#fbfdfe",
    accent: "#0e7c99",
    text: "#13262e",
  },
  latte: {
    label: "Latte",
    background: "#f3ece4",
    card: "#fbf7f2",
    accent: "#8a5a3b",
    text: "#2f2219",
  },
  cloud: {
    label: "Cloud",
    background: "#f4f5f7",
    card: "#ffffff",
    accent: "#4a5bdc",
    text: "#1b1f27",
  },
  meadow: {
    label: "Meadow",
    background: "#f2f6e8",
    card: "#fcfdf6",
    accent: "#4f7d17",
    text: "#22301a",
  },
  coral: {
    label: "Coral",
    background: "#fff1ee",
    card: "#fffaf8",
    accent: "#ce422d",
    text: "#3a1712",
  },
  porcelain: {
    label: "Porcelain",
    background: "#f5f7fa",
    card: "#ffffff",
    accent: "#2c6fbb",
    text: "#18202c",
  },
  honey: {
    label: "Honey",
    background: "#fbf3e2",
    card: "#fffbf2",
    accent: "#a3650a",
    text: "#33260c",
  },
  seafoam: {
    label: "Seafoam",
    background: "#edf7f5",
    card: "#fbfefd",
    accent: "#127f73",
    text: "#11302c",
  },
};

/** Whether each test theme is light or dark (decides the page's light/dark on the test page). */
export const TYPING_THEME_SCHEME: Record<Exclude<TypingTheme, "app">, "light" | "dark"> = {
  ocean: "light",
  sunset: "light",
  forest: "light",
  mono: "light",
  night: "dark",
  contrast: "dark",
  light: "light",
  dark: "dark",
  simple: "dark",
  paper: "light",
  slate: "light",
  sand: "light",
  blush: "light",
  sage: "light",
  graphite: "dark",
  midnight: "dark",
  carbon: "dark",
  espresso: "dark",
  "deep-sea": "dark",
  dusk: "dark",
  nebula: "dark",
  ember: "dark",
  abyss: "dark",
  plum: "dark",
  moss: "dark",
  cobalt: "dark",
  volcano: "dark",
  "polar-night": "dark",
  lagoon: "dark",
  rosewood: "dark",
  storm: "dark",
  copper: "dark",
  jade: "dark",
  orchid: "dark",
  linen: "light",
  mint: "light",
  lavender: "light",
  peach: "light",
  sky: "light",
  lemon: "light",
  rose: "light",
  glacier: "light",
  latte: "light",
  cloud: "light",
  meadow: "light",
  coral: "light",
  porcelain: "light",
  honey: "light",
  seafoam: "light",
};

/** Readable text on a solid accent: dark on light accents, white on dark ones. */
function textOn(hex: string): string {
  const value = Number.parseInt(hex.slice(1), 16);
  const channel = (shift: number) => {
    const c = ((value >> shift) & 0xff) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * channel(16) + 0.7152 * channel(8) + 0.0722 * channel(0);
  return luminance > 0.4 ? "#111114" : "#ffffff";
}

/**
 * Attributes and style for the test's stage: the theme (scoped token overrides), an
 * optional custom accent, and the pattern. Everything inside reads the tokens.
 */
export function stageTheme(display: Pick<TypingDisplay, "theme" | "accent">) {
  const style: CSSProperties & Record<`--${string}`, string> = {};
  if (display.accent) {
    style["--tl-accent"] = display.accent;
    style["--tl-accent-fg"] = textOn(display.accent);
    style["--tl-accent-soft"] = `color-mix(in srgb, ${display.accent} 16%, var(--tl-surface))`;
  }
  return {
    "data-typing-theme": display.theme === "app" ? undefined : display.theme,
    style,
  };
}

/** The pattern backdrop's settings, or null when the pattern is off. */
export function patternLayer(
  display: Pick<TypingDisplay, "backgroundPattern" | "patternStyle" | "patternStrength">,
) {
  if (!display.backgroundPattern) return null;
  // 10–100% strength: from a whisper (5%) to clearly there (20%) at the edges, and a corner
  // glow that grows with it. Always well below the text.
  const share = (display.patternStrength - 10) / 90;
  return {
    pattern: display.patternStyle,
    style: {
      "--tl-pattern-alpha": `${(5 + share * 15).toFixed(1)}%`,
      "--tl-pattern-glow": (0.35 + share * 0.65).toFixed(2),
    } as CSSProperties,
  };
}
