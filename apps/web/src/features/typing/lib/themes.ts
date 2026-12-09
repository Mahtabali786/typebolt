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
};

/** Whether each test theme is light or dark (decides the page's light/dark on the test page). */
export const TYPING_THEME_SCHEME: Record<Exclude<TypingTheme, "app">, "light" | "dark"> = {
  ocean: "light",
  sunset: "light",
  forest: "light",
  mono: "light",
  night: "dark",
  contrast: "dark",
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
export function stageTheme(display: Pick<TypingDisplay, "theme" | "accent" | "backgroundPattern">) {
  const style: CSSProperties & Record<`--${string}`, string> = {};
  if (display.accent) {
    style["--tl-accent"] = display.accent;
    style["--tl-accent-fg"] = textOn(display.accent);
    style["--tl-accent-soft"] = `color-mix(in srgb, ${display.accent} 16%, var(--tl-surface))`;
  }
  return {
    "data-typing-theme": display.theme === "app" ? undefined : display.theme,
    "data-typing-pattern": display.backgroundPattern ? "" : undefined,
    style,
  };
}
