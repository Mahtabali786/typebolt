import type { TypingFont } from "@typinglab/shared";
import {
  Anonymous_Pro,
  Atkinson_Hyperlegible,
  Audiowide,
  Cascadia_Code,
  Cascadia_Mono,
  DM_Sans,
  Fira_Code,
  Geist,
  Geist_Mono,
  IBM_Plex_Mono,
  IBM_Plex_Serif,
  Inconsolata,
  Lato,
  Lexend,
  Lora,
  Manrope,
  Merriweather,
  Nunito,
  Open_Sans,
  Orbitron,
  Plus_Jakarta_Sans,
  Press_Start_2P,
  Roboto,
  Roboto_Mono,
  Share_Tech_Mono,
  Silkscreen,
  Source_Code_Pro,
  Source_Serif_4,
  Space_Mono,
  Ubuntu_Mono,
  Victor_Mono,
  VT323,
  Work_Sans,
} from "next/font/google";

// Not on Google Fonts: self-hosted from Fontsource (SIL Open Font License). Each file below
// only declares the faces; the browser downloads a font file when that font is shown.
import "@fontsource/commit-mono/latin-300.css";
import "@fontsource/commit-mono/latin-400.css";
import "@fontsource/commit-mono/latin-500.css";
import "@fontsource/commit-mono/latin-600.css";
import "@fontsource/commit-mono/latin-700.css";
import "@fontsource/monaspace-neon/latin-300.css";
import "@fontsource/monaspace-neon/latin-400.css";
import "@fontsource/monaspace-neon/latin-500.css";
import "@fontsource/monaspace-neon/latin-600.css";
import "@fontsource/monaspace-neon/latin-700.css";
import "@fontsource/monaspace-argon/latin-300.css";
import "@fontsource/monaspace-argon/latin-400.css";
import "@fontsource/monaspace-argon/latin-500.css";
import "@fontsource/monaspace-argon/latin-600.css";
import "@fontsource/monaspace-argon/latin-700.css";
import "@fontsource/monaspace-krypton/latin-300.css";
import "@fontsource/monaspace-krypton/latin-400.css";
import "@fontsource/monaspace-krypton/latin-500.css";
import "@fontsource/monaspace-krypton/latin-600.css";
import "@fontsource/monaspace-krypton/latin-700.css";
import "@fontsource/monaspace-radon/latin-300.css";
import "@fontsource/monaspace-radon/latin-400.css";
import "@fontsource/monaspace-radon/latin-500.css";
import "@fontsource/monaspace-radon/latin-600.css";
import "@fontsource/monaspace-radon/latin-700.css";
import "@fontsource/monaspace-xenon/latin-300.css";
import "@fontsource/monaspace-xenon/latin-400.css";
import "@fontsource/monaspace-xenon/latin-500.css";
import "@fontsource/monaspace-xenon/latin-600.css";
import "@fontsource/monaspace-xenon/latin-700.css";

/*
 * Fonts for the typing text (Settings → Typing → Font). Only the default is preloaded: each is a CSS
 * variable whose file the browser downloads only when that font is actually shown.
 * JetBrains Mono and Inter are the site's own fonts (root layout); Georgia and the serif use
 * the system's, with nothing to download. Static fonts load the weights the weight slider
 * offers (300–700) where the font has them; variable fonts have them all. (Font loader
 * options must be written out literally: Next reads them at build time.)
 */

const fira = Fira_Code({ subsets: ["latin"], variable: "--font-fira-code", preload: false });
// The default font is preloaded: the test is the home page, and text drawn in a fallback
// first would jump (a layout shift) when the real font arrived.
const roboto = Roboto_Mono({ subsets: ["latin"], variable: "--font-roboto-mono", preload: true });
const plex = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-ibm-plex-mono",
  preload: false,
});
const sourceCode = Source_Code_Pro({
  subsets: ["latin"],
  variable: "--font-source-code-pro",
  preload: false,
});
const spaceMono = Space_Mono({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-space-mono",
  preload: false,
});
const ubuntuMono = Ubuntu_Mono({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-ubuntu-mono",
  preload: false,
});
const inconsolata = Inconsolata({
  subsets: ["latin"],
  variable: "--font-inconsolata",
  preload: false,
});
const anonymous = Anonymous_Pro({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-anonymous-pro",
  preload: false,
});
const cascadiaCode = Cascadia_Code({
  subsets: ["latin"],
  variable: "--font-cascadia-code",
  preload: false,
});
const cascadiaMono = Cascadia_Mono({
  subsets: ["latin"],
  variable: "--font-cascadia-mono",
  preload: false,
});
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", preload: false });
const victor = Victor_Mono({ subsets: ["latin"], variable: "--font-victor-mono", preload: false });
const geist = Geist({ subsets: ["latin"], variable: "--font-geist", preload: false });
const robotoSans = Roboto({ subsets: ["latin"], variable: "--font-roboto", preload: false });
const openSans = Open_Sans({ subsets: ["latin"], variable: "--font-open-sans", preload: false });
const lato = Lato({
  subsets: ["latin"],
  weight: ["300", "400", "700"],
  variable: "--font-lato",
  preload: false,
});
const workSans = Work_Sans({ subsets: ["latin"], variable: "--font-work-sans", preload: false });
const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-dm-sans", preload: false });
const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", preload: false });
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  preload: false,
});
const merriweather = Merriweather({
  subsets: ["latin"],
  variable: "--font-merriweather",
  preload: false,
});
const lora = Lora({ subsets: ["latin"], variable: "--font-lora", preload: false });
const plexSerif = IBM_Plex_Serif({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-ibm-plex-serif",
  preload: false,
});
const sourceSerif = Source_Serif_4({
  subsets: ["latin"],
  variable: "--font-source-serif",
  preload: false,
});
const vt323 = VT323({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-vt323",
  preload: false,
});
const shareTech = Share_Tech_Mono({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-share-tech-mono",
  preload: false,
});
const silkscreen = Silkscreen({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-silkscreen",
  preload: false,
});
const pressStart = Press_Start_2P({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-press-start",
  preload: false,
});
const orbitron = Orbitron({ subsets: ["latin"], variable: "--font-orbitron", preload: false });
const audiowide = Audiowide({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-audiowide",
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
export const TYPING_FONT_VARIABLES = [
  fira,
  roboto,
  plex,
  sourceCode,
  spaceMono,
  ubuntuMono,
  inconsolata,
  anonymous,
  cascadiaCode,
  cascadiaMono,
  geistMono,
  victor,
  geist,
  robotoSans,
  openSans,
  lato,
  workSans,
  dmSans,
  manrope,
  jakarta,
  merriweather,
  lora,
  plexSerif,
  sourceSerif,
  vt323,
  shareTech,
  silkscreen,
  pressStart,
  orbitron,
  audiowide,
  lexend,
  nunito,
  atkinson,
]
  .map((font) => font.variable)
  .join(" ");

export const FONT_GROUPS = [
  "Monospace & developer",
  "Clean & minimal",
  "Classic & editorial",
  "Retro & terminal",
  "Readable",
] as const;
export type FontGroup = (typeof FONT_GROUPS)[number];

export interface TypingFontInfo {
  label: string;
  family: string;
  /** Monospaced fonts keep columns aligned (code tests) and the caret steady. */
  mono: boolean;
  group: FontGroup;
  /** The font has only one weight (the weight slider then changes nothing). */
  singleWeight?: boolean;
}

const MONO = "ui-monospace, monospace";
const SANS = "ui-sans-serif, system-ui, sans-serif";
const SERIF = "ui-serif, Georgia, serif";

function info(
  label: string,
  family: string,
  group: FontGroup,
  mono: boolean,
  singleWeight = false,
): TypingFontInfo {
  const fallback = mono ? MONO : group === "Classic & editorial" ? SERIF : SANS;
  return {
    label,
    family: `${family}, ${fallback}`,
    mono,
    group,
    ...(singleWeight && { singleWeight }),
  };
}

const DEV: FontGroup = "Monospace & developer";
const CLEAN: FontGroup = "Clean & minimal";
const CLASSIC: FontGroup = "Classic & editorial";
const RETRO: FontGroup = "Retro & terminal";

export const TYPING_FONT_INFO: Record<TypingFont, TypingFontInfo> = {
  "jetbrains-mono": info("JetBrains Mono", "var(--font-jetbrains-mono)", DEV, true),
  "fira-code": info("Fira Code", "var(--font-fira-code)", DEV, true),
  "ibm-plex-mono": info("IBM Plex Mono", "var(--font-ibm-plex-mono)", DEV, true),
  "source-code-pro": info("Source Code Pro", "var(--font-source-code-pro)", DEV, true),
  "roboto-mono": info("Roboto Mono", "var(--font-roboto-mono)", DEV, true),
  "space-mono": info("Space Mono", "var(--font-space-mono)", DEV, true),
  "ubuntu-mono": info("Ubuntu Mono", "var(--font-ubuntu-mono)", DEV, true),
  inconsolata: info("Inconsolata", "var(--font-inconsolata)", DEV, true),
  "anonymous-pro": info("Anonymous Pro", "var(--font-anonymous-pro)", DEV, true),
  "cascadia-code": info("Cascadia Code", "var(--font-cascadia-code)", DEV, true),
  "cascadia-mono": info("Cascadia Mono", "var(--font-cascadia-mono)", DEV, true),
  "geist-mono": info("Geist Mono", "var(--font-geist-mono)", DEV, true),
  "commit-mono": info("Commit Mono", "'Commit Mono'", DEV, true),
  "victor-mono": info("Victor Mono", "var(--font-victor-mono)", DEV, true),
  "monaspace-neon": info("Monaspace Neon", "'Monaspace Neon'", DEV, true),
  "monaspace-argon": info("Monaspace Argon", "'Monaspace Argon'", DEV, true),
  "monaspace-krypton": info("Monaspace Krypton", "'Monaspace Krypton'", DEV, true),
  "monaspace-radon": info("Monaspace Radon", "'Monaspace Radon'", DEV, true),
  "monaspace-xenon": info("Monaspace Xenon", "'Monaspace Xenon'", DEV, true),
  inter: info("Inter", "var(--font-inter)", CLEAN, false),
  geist: info("Geist", "var(--font-geist)", CLEAN, false),
  roboto: info("Roboto", "var(--font-roboto)", CLEAN, false),
  "open-sans": info("Open Sans", "var(--font-open-sans)", CLEAN, false),
  lato: info("Lato", "var(--font-lato)", CLEAN, false),
  "work-sans": info("Work Sans", "var(--font-work-sans)", CLEAN, false),
  "dm-sans": info("DM Sans", "var(--font-dm-sans)", CLEAN, false),
  manrope: info("Manrope", "var(--font-manrope)", CLEAN, false),
  "plus-jakarta-sans": info("Plus Jakarta Sans", "var(--font-plus-jakarta)", CLEAN, false),
  georgia: info("Georgia", "Georgia", CLASSIC, false),
  merriweather: info("Merriweather", "var(--font-merriweather)", CLASSIC, false),
  lora: info("Lora", "var(--font-lora)", CLASSIC, false),
  "ibm-plex-serif": info("IBM Plex Serif", "var(--font-ibm-plex-serif)", CLASSIC, false),
  "source-serif-4": info("Source Serif 4", "var(--font-source-serif)", CLASSIC, false),
  vt323: info("VT323", "var(--font-vt323)", RETRO, true, true),
  "share-tech-mono": info("Share Tech Mono", "var(--font-share-tech-mono)", RETRO, true, true),
  silkscreen: info("Silkscreen", "var(--font-silkscreen)", RETRO, false),
  "press-start-2p": info("Press Start 2P", "var(--font-press-start)", RETRO, true, true),
  orbitron: info("Orbitron", "var(--font-orbitron)", RETRO, false),
  audiowide: info("Audiowide", "var(--font-audiowide)", RETRO, false, true),
  lexend: info("Lexend", "var(--font-lexend)", "Readable", false),
  nunito: info("Nunito", "var(--font-nunito)", "Readable", false),
  atkinson: info("Atkinson Hyperlegible", "var(--font-atkinson)", "Readable", false),
  serif: info("Serif", "Cambria, 'Times New Roman'", "Readable", false),
};

/** The text style the typing engine (and the font preview) use for a display's settings. */
export function typingTextStyle(
  look: {
    font: TypingFont;
    fontWeight: number;
    letterSpacing: number;
    wordSpacing: number;
  },
  forceMono = false,
) {
  const font = forceMono && !TYPING_FONT_INFO[look.font].mono ? "jetbrains-mono" : look.font;
  return {
    fontFamily: TYPING_FONT_INFO[font].family,
    fontWeight: look.fontWeight,
    letterSpacing: look.letterSpacing ? `${String(look.letterSpacing)}em` : undefined,
    wordSpacing: look.wordSpacing ? `${String(look.wordSpacing)}em` : undefined,
  };
}
