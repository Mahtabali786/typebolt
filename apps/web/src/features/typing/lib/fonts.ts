import type { TypingFont } from "@typinglab/shared";
import {
  Atkinson_Hyperlegible,
  Fira_Code,
  IBM_Plex_Mono,
  Lexend,
  Nunito,
  Roboto_Mono,
  Source_Code_Pro,
} from "next/font/google";

/*
 * Fonts for the typing text (Settings → Typing → Font). Not preloaded: each is a CSS
 * variable whose file the browser downloads only when that font is actually shown.
 * JetBrains Mono is the site's own monospace font (root layout); the serif uses the
 * system's, with nothing to download.
 */
const fira = Fira_Code({ subsets: ["latin"], variable: "--font-fira-code", preload: false });
const roboto = Roboto_Mono({ subsets: ["latin"], variable: "--font-roboto-mono", preload: false });
const plex = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-ibm-plex-mono",
  preload: false,
});
const sourceCode = Source_Code_Pro({
  subsets: ["latin"],
  variable: "--font-source-code-pro",
  preload: false,
});
const lexend = Lexend({ subsets: ["latin"], variable: "--font-lexend", preload: false });
const nunito = Nunito({ subsets: ["latin"], variable: "--font-nunito", preload: false });
const atkinson = Atkinson_Hyperlegible({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-atkinson",
  preload: false,
});

/** Class names that declare every font variable (apply once, on the test's stage). */
export const TYPING_FONT_VARIABLES = [fira, roboto, plex, sourceCode, lexend, nunito, atkinson]
  .map((font) => font.variable)
  .join(" ");

export interface TypingFontInfo {
  label: string;
  family: string;
  /** Monospaced fonts keep columns aligned (code tests). */
  mono: boolean;
}

export const TYPING_FONT_INFO: Record<TypingFont, TypingFontInfo> = {
  "jetbrains-mono": {
    label: "JetBrains Mono",
    family: "var(--font-jetbrains-mono), ui-monospace, monospace",
    mono: true,
  },
  "fira-code": { label: "Fira Code", family: "var(--font-fira-code), monospace", mono: true },
  "roboto-mono": {
    label: "Roboto Mono",
    family: "var(--font-roboto-mono), monospace",
    mono: true,
  },
  "ibm-plex-mono": {
    label: "IBM Plex Mono",
    family: "var(--font-ibm-plex-mono), monospace",
    mono: true,
  },
  "source-code-pro": {
    label: "Source Code Pro",
    family: "var(--font-source-code-pro), monospace",
    mono: true,
  },
  lexend: { label: "Lexend", family: "var(--font-lexend), sans-serif", mono: false },
  nunito: { label: "Nunito", family: "var(--font-nunito), sans-serif", mono: false },
  atkinson: {
    label: "Atkinson Hyperlegible",
    family: "var(--font-atkinson), sans-serif",
    mono: false,
  },
  serif: {
    label: "Serif",
    family: "ui-serif, Georgia, Cambria, 'Times New Roman', serif",
    mono: false,
  },
};
