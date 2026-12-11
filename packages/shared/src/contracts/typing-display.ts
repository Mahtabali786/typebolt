import { z } from "zod";

import {
  appearancePatchSchema,
  appearanceSchema,
  DEFAULT_APPEARANCE,
  type Appearance,
} from "./appearance.js";

/**
 * How the typing test looks and moves: theme, font, text layout, motion and which live
 * stats show. Stored as one JSON document per user (`user_settings.display`) and per
 * browser for visitors. Reading always goes through `typingDisplaySchema`, which repairs
 * missing or invalid fields with their defaults, so older documents never break the page.
 */

/** "app" follows the site's light or dark theme; the others recolour the test area. */
export const TYPING_THEMES = [
  "app",
  "ocean",
  "sunset",
  "forest",
  "mono",
  "night",
  "contrast",
  // Professional: light
  "paper",
  "slate",
  "sand",
  "blush",
  "sage",
  // Professional: dark
  "graphite",
  "midnight",
  "carbon",
  "espresso",
  "deep-sea",
  // More dark themes
  "dusk",
  "nebula",
  "ember",
  "abyss",
  "plum",
  "moss",
  "cobalt",
  "volcano",
  "polar-night",
  "lagoon",
  "rosewood",
  "storm",
  "copper",
  "jade",
  "orchid",
  // More light themes
  "linen",
  "mint",
  "lavender",
  "peach",
  "sky",
  "lemon",
  "rose",
  "glacier",
  "latte",
  "cloud",
  "meadow",
  "coral",
  "porcelain",
  "honey",
  "seafoam",
] as const;
export type TypingTheme = (typeof TYPING_THEMES)[number];

/**
 * Fonts for the typing text, grouped in the settings (the web app's `fonts.ts`). Monospaced
 * fonts come first and are the recommended ones: equal widths keep the caret and the
 * columns steady. The last four predate the groups and stay for players who chose them.
 */
export const TYPING_FONTS = [
  // Monospace & developer
  "jetbrains-mono",
  "fira-code",
  "ibm-plex-mono",
  "source-code-pro",
  "roboto-mono",
  "space-mono",
  "ubuntu-mono",
  "inconsolata",
  "anonymous-pro",
  "cascadia-code",
  "cascadia-mono",
  "geist-mono",
  "commit-mono",
  "victor-mono",
  "monaspace-neon",
  "monaspace-argon",
  "monaspace-krypton",
  "monaspace-radon",
  "monaspace-xenon",
  // Clean & minimal
  "inter",
  "geist",
  "roboto",
  "open-sans",
  "lato",
  "work-sans",
  "dm-sans",
  "manrope",
  "plus-jakarta-sans",
  // Classic & editorial
  "georgia",
  "merriweather",
  "lora",
  "ibm-plex-serif",
  "source-serif-4",
  // Retro & terminal
  "vt323",
  "share-tech-mono",
  "silkscreen",
  "press-start-2p",
  "orbitron",
  "audiowide",
  // Readable (earlier choices)
  "lexend",
  "nunito",
  "atkinson",
  "serif",
] as const;
export type TypingFont = (typeof TYPING_FONTS)[number];

/**
 * Patterns behind the whole page (Settings → Theme, with "Background pattern" on). Still
 * drawings in the theme's colours, strongest around the edges of the screen and faded to a
 * trace in the middle, with a soft glow in two corners; they cost nothing while typing.
 */
export const BACKGROUND_PATTERNS = [
  "contour",
  "flow",
  "constellation",
  "mesh",
  "blueprint",
  "isometric",
  "halftone",
  "rings",
  "grain",
  "dots",
] as const;
export type BackgroundPattern = (typeof BACKGROUND_PATTERNS)[number];

/** Patterns from the first set, mapped to their closest successor. */
const LEGACY_PATTERNS: Record<string, BackgroundPattern> = {
  topography: "contour",
  waves: "flow",
  circuit: "constellation",
  grid: "blueprint",
  crosshatch: "blueprint",
  hexagons: "isometric",
  diagonal: "flow",
};

export const TEXT_WIDTHS = ["narrow", "normal", "wide"] as const;
export type TextWidth = (typeof TEXT_WIDTHS)[number];

export const CARET_BLINKS = ["off", "slow", "normal", "fast"] as const;
export type CaretBlink = (typeof CARET_BLINKS)[number];

/**
 * How the caret looks on top of its shape (bar, block, underline): a plain accent caret, a
 * thin line, or an animated effect. Effects only paint; the caret's position never changes.
 */
export const CARET_EFFECTS = [
  "classic",
  "thin",
  "soft-glow",
  "pulse",
  "neon",
  "gradient",
  "flame",
  "blue-flame",
  "electric",
  "cyberpunk",
  "comet",
] as const;
export type CaretEffect = (typeof CARET_EFFECTS)[number];

/**
 * Caret effects (Settings → Caret), in three groups. The caret itself takes the effect's
 * look and grows through four levels with the typing speed: a flame keeps its colour while
 * it grows from a small flame to an intense one. "none" is a plain, still caret.
 */
export const CARET_FX = [
  "none",
  "flame-red",
  "flame-orange",
  "flame-blue",
  "flame-purple",
  "flame-white",
  "flame-rainbow",
  "spark",
  "lightning",
  "neon",
  "pulse",
  "trail",
  "rainbow",
  "firefly",
  "plasma",
] as const;
export type CaretFx = (typeof CARET_FX)[number];
export const CARET_FX_GROUPS = {
  flame: [
    "flame-red",
    "flame-orange",
    "flame-blue",
    "flame-purple",
    "flame-white",
    "flame-rainbow",
  ],
  energy: ["spark", "lightning", "neon", "pulse"],
  special: ["trail", "rainbow", "firefly", "plasma"],
} as const satisfies Record<string, readonly Exclude<CaretFx, "none">[]>;
export type CaretFxGroup = keyof typeof CARET_FX_GROUPS;

/** The group a caret effect belongs to, or null for the plain caret. */
export function caretFxGroup(fx: CaretFx): CaretFxGroup | null {
  for (const [group, list] of Object.entries(CARET_FX_GROUPS)) {
    if ((list as readonly string[]).includes(fx)) return group as CaretFxGroup;
  }
  return null;
}

/** Milestone celebrations (Settings → Milestones), drawn around the caret. */
export const CELEBRATIONS = [
  "electric-spark",
  "star-pop",
  "golden-explosion",
  "cosmic-blast",
  "lightning-strike",
  "confetti-shower",
  "fire-burst",
  "shockwave",
  "fireworks",
  "pixel-explosion",
  "meteor-shower",
  "water-splash",
] as const;
export type Celebration = (typeof CELEBRATIONS)[number];
/** What a milestone plays: a celebration, or nothing. */
export const CELEBRATION_CHOICES = [...CELEBRATIONS, "off"] as const;
export type CelebrationChoice = (typeof CELEBRATION_CHOICES)[number];
/** Earlier defaults (all three milestones, then two): saved copies move to the current one. */
const OLD_DEFAULT_MILESTONES = new Set([
  "electric-spark,golden-explosion,fireworks",
  "golden-explosion,off,fireworks",
]);
export const CELEBRATION_INTENSITIES = ["low", "medium", "high"] as const;
export type CelebrationIntensity = (typeof CELEBRATION_INTENSITIES)[number];

/**
 * By default two milestones celebrate, far apart: the first and the top one (the middle is
 * off).
 */
export const DEFAULT_CELEBRATE_EFFECTS: [CelebrationChoice, CelebrationChoice, CelebrationChoice] =
  ["electric-spark", "off", "off"];

/**
 * Default speeds (WPM) at which the caret effect reaches levels 2, 3 and 4. The same speeds
 * are the test's milestones.
 */
export const DEFAULT_CARET_THRESHOLDS: readonly [number, number, number] = [30, 50, 80];

/** The effect's level (1–4) at a speed, for thresholds where levels 2, 3 and 4 begin. */
export function caretFxLevel(wpm: number, thresholds: readonly number[]): 1 | 2 | 3 | 4 {
  const [two = 30, three = 50, four = 80] = thresholds;
  if (wpm >= four) return 4;
  if (wpm >= three) return 3;
  if (wpm >= two) return 2;
  return 1;
}

/**
 * Who represents the player on the race track, seen by everyone in the race: their profile
 * picture, or an animated character in the player's own colour.
 */
export const RACE_CHARACTERS = ["runner", "fox", "robot", "rocket", "avatar"] as const;
export type RaceCharacter = (typeof RACE_CHARACTERS)[number];

/**
 * Racer colourways. "classic" is the colour of the player's name, for everyone; the others
 * are earned by racing (RACE_SKIN_INFO). The server checks a colourway is unlocked before
 * anyone else sees it.
 */
export const RACE_SKINS = ["classic", "ember", "frost", "gold", "neon"] as const;
export type RaceSkin = (typeof RACE_SKINS)[number];

/** What a player has done in races, for unlocking colourways. */
export interface RaceUnlockStats {
  /** Races finished. */
  races: number;
  /** Races won against at least one other person. */
  wins: number;
  /** Fastest verified race, in wpm. */
  bestWpm: number;
}

export const RACE_SKIN_INFO: Record<
  RaceSkin,
  {
    label: string;
    /** Body and shade colours; null: the player's own name colour. */
    colors: { main: string; dark: string } | null;
    requirement: string;
    /** How far along the player is (0–1), from their race stats. */
    progress: (stats: RaceUnlockStats) => number;
  }
> = {
  classic: {
    label: "Classic",
    colors: null,
    requirement: "Your name's own colour",
    progress: () => 1,
  },
  ember: {
    label: "Ember",
    colors: { main: "#ff6a2b", dark: "#a8300c" },
    requirement: "Finish 10 races",
    progress: (stats) => stats.races / 10,
  },
  frost: {
    label: "Frost",
    colors: { main: "#7fd3ff", dark: "#2b6f9e" },
    requirement: "Finish 50 races",
    progress: (stats) => stats.races / 50,
  },
  gold: {
    label: "Gold",
    colors: { main: "#f2c230", dark: "#94680a" },
    requirement: "Win 10 races against other people",
    progress: (stats) => stats.wins / 10,
  },
  neon: {
    label: "Neon",
    colors: { main: "#ff3fd8", dark: "#5a1fd1" },
    requirement: "Race at 100 wpm or more",
    progress: (stats) => stats.bestWpm / 100,
  },
};

export const raceUnlockStatsSchema = z.object({
  races: z.number().int().nonnegative(),
  wins: z.number().int().nonnegative(),
  bestWpm: z.number().nonnegative(),
});

export function isSkinUnlocked(skin: RaceSkin, stats: RaceUnlockStats): boolean {
  return RACE_SKIN_INFO[skin].progress(stats) >= 1;
}

/**
 * How racers move on this player's screen. Smooth: a natural run cycle. Bouncy: livelier,
 * with squash and stretch. Sprint: a faster stride, leaning in, snappier gliding. Minimal:
 * characters glide without a run cycle (also what reduced motion and motion "off" give).
 * Instant: positions jump with each update instead of gliding.
 */
export const RACE_ANIMATIONS = ["smooth", "bouncy", "sprint", "minimal", "instant"] as const;
export type RaceAnimation = (typeof RACE_ANIMATIONS)[number];

/**
 * How a correctly typed character leaves: it is drawn on an overlay and animated away while
 * the typed character settles back in underneath. Purely visual: the text, the caret, the
 * scores and the timing never depend on it.
 */
export const TYPING_EFFECTS = [
  "particle-dissolve",
  "mini-explosion",
  "smoke-fade",
  "glitch",
  "liquid-splash",
  "shrink-fade",
  "fold-collapse",
  "fly-away",
  "magnetic-pull",
  "rotation-fade",
  "vertical-drop",
  "fade-out",
  "scale-down",
  "blur-away",
  "slide-up",
  "slide-down",
  "dissolve",
  "soft-pop",
] as const;
export type TypingEffect = (typeof TYPING_EFFECTS)[number];

/**
 * An extra flourish on the typed character, on top of its correct-character animation
 * (Motion): a bounce, a wave through the next letters, a glow, an impact.
 */
export const KEYSTROKE_EFFECTS = ["bounce", "wave", "glow", "impact", "none"] as const;
export type KeystrokeEffect = (typeof KEYSTROKE_EFFECTS)[number];

/**
 * The effect other racers see on a player's characters: their chosen effect, "random" (each
 * character's effect then follows from its position, so every screen shows the same one) or
 * "none" when they turned effects off.
 */
export type RaceEffect = TypingEffect | "random" | "none";

/**
 * Motion presets: each sets the timing of every animation and a full set of the animation
 * choices below, which the player may then change one by one. Off: nothing animates (also
 * what reduced motion gives).
 */
export const MOTION_LEVELS = [
  "smooth",
  "playful",
  "calm",
  "energetic",
  "retro",
  "minimal",
  "cyber",
  "float",
  "off",
] as const;
export type MotionLevel = (typeof MOTION_LEVELS)[number];

/** How a correctly typed character lands. */
export const CORRECT_ANIMATIONS = [
  "fade",
  "scale-in",
  "slide",
  "slide-down",
  "dissolve",
  "pop",
  "elastic",
  "typewriter",
  "glow",
  "color",
  "float",
] as const;
export type CorrectAnimation = (typeof CORRECT_ANIMATIONS)[number];
/** How a mistyped character reacts. */
export const INCORRECT_ANIMATIONS = ["shake", "glitch", "bounce", "flash"] as const;
export type IncorrectAnimation = (typeof INCORRECT_ANIMATIONS)[number];
/** How a word finished without mistakes acknowledges it. */
export const WORD_ANIMATIONS = ["fade", "slide", "pop", "none"] as const;
export type WordAnimation = (typeof WORD_ANIMATIONS)[number];
/** The caret: gliding (blinks while waiting), jumping and blinking, gliding with a pulse, still. */
export const CARET_MOTIONS = ["smooth", "blink", "pulse", "static"] as const;
export type CaretMotion = (typeof CARET_MOTIONS)[number];
/** The streak counter as it grows. */
export const STREAK_EFFECTS = ["glow", "pop", "confetti", "none"] as const;
export type StreakEffect = (typeof STREAK_EFFECTS)[number];
/** The progress bar. */
export const PROGRESS_ANIMATIONS = ["smooth", "spring", "instant"] as const;
export type ProgressAnimation = (typeof PROGRESS_ANIMATIONS)[number];
/** The word (or the text) when a mistake is made. */
export const ERROR_FEEDBACKS = ["shake", "flash", "subtle", "none"] as const;
export type ErrorFeedback = (typeof ERROR_FEEDBACKS)[number];
/** Behind the test: drifting particles, a slow ambient glow, or nothing. */
export const BACKGROUND_EFFECTS = ["particles", "glow", "none"] as const;
export type BackgroundEffect = (typeof BACKGROUND_EFFECTS)[number];
/**
 * A hand over the on-screen keyboard that types along: a drawn hand, fingertip markers, only
 * the finger that types, or just the keys going down. Purely visual, driven by the keys.
 */
export const HAND_ANIMATIONS = ["off", "realistic", "minimal", "finger", "keys"] as const;
export type HandAnimation = (typeof HAND_ANIMATIONS)[number];
/** The hands' colour: shaded in the theme's own colours, or one of several skin tones. */
export const HAND_TONES = ["theme", "light", "medium", "tan", "deep"] as const;
export type HandTone = (typeof HAND_TONES)[number];

/** How far things move: a multiplier on every animation's travel, scale and shake. */
export const MOTION_INTENSITIES = ["low", "medium", "high"] as const;
export type MotionIntensity = (typeof MOTION_INTENSITIES)[number];

export const TYPING_DISPLAY_LIMITS = {
  fontSize: { min: 16, max: 40 },
  lineHeight: { min: 1.3, max: 2.4 },
  fontWeight: { min: 300, max: 700 },
  /** In em. */
  letterSpacing: { min: -0.05, max: 0.3 },
  wordSpacing: { min: -0.2, max: 0.8 },
  /** Hand animation, in percent. */
  handSpeed: { min: 50, max: 200 },
  handIntensity: { min: 10, max: 100 },
  handSmoothness: { min: 0, max: 100 },
  visibleLines: { min: 2, max: 6 },
  /** Caret effect: how strong it looks, in percent, and the speeds that set its level. */
  caretFxIntensity: { min: 10, max: 100 },
  caretFxThreshold: { min: 5, max: 250 },
  celebrateDuration: { min: 600, max: 3000 },
  /** How visible the background pattern is, in percent. */
  patternStrength: { min: 10, max: 100 },
  /** Typing effects, in percent: speed of the animation, how far it goes, how many particles. */
  typingEffectSpeed: { min: 50, max: 200 },
  typingEffectIntensity: { min: 10, max: 100 },
  particleDensity: { min: 0, max: 100 },
} as const;

const L = TYPING_DISPLAY_LIMITS;

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

const fields = {
  theme: z.enum(TYPING_THEMES),
  /** Custom accent (caret, highlights) over the theme's own; null uses the theme's. */
  accent: z.string().regex(HEX_COLOR, "Use a colour like #1f7fd1").nullable(),
  font: z.enum(TYPING_FONTS),
  fontSize: z
    .number()
    .int()
    .min(TYPING_DISPLAY_LIMITS.fontSize.min)
    .max(TYPING_DISPLAY_LIMITS.fontSize.max),
  lineHeight: z
    .number()
    .min(TYPING_DISPLAY_LIMITS.lineHeight.min)
    .max(TYPING_DISPLAY_LIMITS.lineHeight.max),
  fontWeight: z
    .number()
    .int()
    .min(TYPING_DISPLAY_LIMITS.fontWeight.min)
    .max(TYPING_DISPLAY_LIMITS.fontWeight.max)
    .refine((weight) => weight % 100 === 0, "Use a weight like 400"),
  letterSpacing: z.number().min(L.letterSpacing.min).max(L.letterSpacing.max),
  wordSpacing: z.number().min(L.wordSpacing.min).max(L.wordSpacing.max),
  visibleLines: z
    .number()
    .int()
    .min(TYPING_DISPLAY_LIMITS.visibleLines.min)
    .max(TYPING_DISPLAY_LIMITS.visibleLines.max),
  textWidth: z.enum(TEXT_WIDTHS),
  motion: z.enum(MOTION_LEVELS),
  correctAnimation: z.enum(CORRECT_ANIMATIONS),
  incorrectAnimation: z.enum(INCORRECT_ANIMATIONS),
  wordAnimation: z.enum(WORD_ANIMATIONS),
  caretMotion: z.enum(CARET_MOTIONS),
  streakEffect: z.enum(STREAK_EFFECTS),
  progressAnimation: z.enum(PROGRESS_ANIMATIONS),
  errorFeedback: z.enum(ERROR_FEEDBACKS),
  backgroundEffect: z.enum(BACKGROUND_EFFECTS),
  motionIntensity: z.enum(MOTION_INTENSITIES),
  /**
   * Reduced motion: nothing moves (typing effects become gentle fades). Always applied when
   * the system asks for reduced motion.
   */
  reducedMotion: z.boolean(),
  /** Particles anywhere: typing effects, confetti, dust, background particles. */
  particleEffects: z.boolean(),
  /** How the caret blinks while waiting (it never blinks mid-typing). */
  caretBlink: z.enum(CARET_BLINKS),
  caretEffect: z.enum(CARET_EFFECTS),
  caretFx: z.enum(CARET_FX),
  /** The effect follows the typing speed through its four levels (otherwise: `caretFxLevel`). */
  caretFxAuto: z.boolean(),
  caretFxLevel: z.number().int().min(1).max(4),
  /** Speeds (WPM) where levels 2, 3 and 4 begin, rising. */
  caretFxThresholds: z
    .tuple([
      z.number().int().min(L.caretFxThreshold.min).max(L.caretFxThreshold.max),
      z.number().int().min(L.caretFxThreshold.min).max(L.caretFxThreshold.max),
      z.number().int().min(L.caretFxThreshold.min).max(L.caretFxThreshold.max),
    ])
    .refine(([a, b, c]) => a < b && b < c, "Each level must start at a higher speed"),
  caretFxIntensity: z.number().int().min(L.caretFxIntensity.min).max(L.caretFxIntensity.max),
  /**
   * Speed milestones (Settings → Milestones): reaching each of the speeds in
   * `caretFxThresholds` (the same speeds that set the caret effect's levels) plays its
   * celebration around the caret, once per test.
   */
  celebrate: z.boolean(),
  celebrateEffects: z.preprocess(
    (value) =>
      Array.isArray(value) && OLD_DEFAULT_MILESTONES.has(value.join(","))
        ? DEFAULT_CELEBRATE_EFFECTS
        : value,
    z.tuple([
      z.enum(CELEBRATION_CHOICES),
      z.enum(CELEBRATION_CHOICES),
      z.enum(CELEBRATION_CHOICES),
    ]),
  ),
  celebrateIntensity: z.enum(CELEBRATION_INTENSITIES),
  /** How long a celebration lasts, in milliseconds. */
  celebrateDuration: z.number().int().min(L.celebrateDuration.min).max(L.celebrateDuration.max),
  /** Celebrate a new personal speed or accuracy record on the result. */
  celebrateRecords: z.boolean(),
  /** A soft dotted pattern behind the test area. */
  backgroundPattern: z.boolean(),
  patternStyle: z.preprocess(
    (value) => (typeof value === "string" ? (LEGACY_PATTERNS[value] ?? value) : value),
    z.enum(BACKGROUND_PATTERNS),
  ),
  patternStrength: z.number().int().min(L.patternStrength.min).max(L.patternStrength.max),
  showTimer: z.boolean(),
  showWpm: z.boolean(),
  showAccuracy: z.boolean(),
  showStreak: z.boolean(),
  showProgress: z.boolean(),
  /** The on-screen keyboard under the test. Hidden until the player turns it on. */
  showKeyboard: z.boolean(),
  /** A second, faint caret that moves at your personal-best speed for this test setup. */
  paceCaret: z.boolean(),
  /** Keyboard guide keys tinted by the finger that presses them. */
  fingerColors: z.boolean(),
  raceCharacter: z.enum(RACE_CHARACTERS),
  /** The racer's colourway (unlocked by racing; the server falls back to "classic"). */
  raceSkin: z.enum(RACE_SKINS),
  raceAnimation: z.enum(RACE_ANIMATIONS),
  /** Race track effects: the trail of distance covered, dust behind runners, speed lines. */
  raceTrail: z.boolean(),
  raceDust: z.boolean(),
  raceSpeedLines: z.boolean(),
  /** Typing effects on or off (they also stop with motion off). */
  typingEffects: z.boolean(),
  typingEffect: z.enum(TYPING_EFFECTS),
  /** A different effect for every character, picked from all of them. */
  typingEffectRandom: z.boolean(),
  typingEffectSpeed: z.number().int().min(L.typingEffectSpeed.min).max(L.typingEffectSpeed.max),
  typingEffectIntensity: z
    .number()
    .int()
    .min(L.typingEffectIntensity.min)
    .max(L.typingEffectIntensity.max),
  particleDensity: z.number().int().min(L.particleDensity.min).max(L.particleDensity.max),
  keystrokeEffect: z.enum(KEYSTROKE_EFFECTS),
  /** Show other racers' effects where their carets pass in a race. */
  rivalEffects: z.boolean(),
  handAnimation: z.enum(HAND_ANIMATIONS),
  handTone: z.enum(HAND_TONES),
  handSpeed: z.number().int().min(L.handSpeed.min).max(L.handSpeed.max),
  handIntensity: z.number().int().min(L.handIntensity.min).max(L.handIntensity.max),
  handSmoothness: z.number().int().min(L.handSmoothness.min).max(L.handSmoothness.max),
  /** Site-wide theme, background and effects (Settings → Appearance). Sent whole. */
  appearance: appearancePatchSchema,
};

export type TypingDisplay = {
  [K in Exclude<keyof typeof fields, "appearance">]: z.output<(typeof fields)[K]>;
} & { appearance: Appearance };

/**
 * Defaults: a quiet, minimal test in the style of the fastest typing sites. A dark neutral
 * Carbon theme with the Mesh backdrop, Roboto Mono at 32 px with 1.6 line spacing, four lines, a smooth line caret, the
 * four live stats, letters that simply change colour (no animations or effects), no keyboard.
 */
export const DEFAULT_TYPING_DISPLAY: TypingDisplay = {
  theme: "carbon",
  accent: null,
  font: "roboto-mono",
  fontSize: 32,
  lineHeight: 1.6,
  fontWeight: 400,
  letterSpacing: 0,
  wordSpacing: 0,
  visibleLines: 4,
  textWidth: "normal",
  motion: "minimal",
  correctAnimation: "color",
  incorrectAnimation: "flash",
  wordAnimation: "none",
  caretMotion: "smooth",
  streakEffect: "none",
  progressAnimation: "smooth",
  errorFeedback: "none",
  backgroundEffect: "none",
  motionIntensity: "medium",
  reducedMotion: false,
  particleEffects: false,
  caretBlink: "normal",
  caretEffect: "classic",
  caretFx: "none",
  caretFxAuto: true,
  celebrate: true,
  celebrateEffects: DEFAULT_CELEBRATE_EFFECTS,
  celebrateIntensity: "medium",
  celebrateDuration: 1400,
  celebrateRecords: true,
  caretFxLevel: 3,
  caretFxThresholds: [...DEFAULT_CARET_THRESHOLDS],
  caretFxIntensity: 70,
  backgroundPattern: true,
  patternStyle: "mesh",
  patternStrength: 50,
  showTimer: true,
  showWpm: true,
  showAccuracy: true,
  showStreak: true,
  showProgress: true,
  showKeyboard: false,
  paceCaret: true,
  fingerColors: true,
  raceCharacter: "runner",
  raceSkin: "classic",
  raceAnimation: "bouncy",
  raceTrail: true,
  raceDust: true,
  raceSpeedLines: true,
  typingEffects: false,
  typingEffect: "particle-dissolve",
  typingEffectRandom: false,
  typingEffectSpeed: 100,
  typingEffectIntensity: 60,
  particleDensity: 50,
  keystrokeEffect: "none",
  rivalEffects: true,
  handAnimation: "keys",
  handTone: "theme",
  handSpeed: 100,
  handIntensity: 60,
  handSmoothness: 60,
  appearance: DEFAULT_APPEARANCE,
};

const d = DEFAULT_TYPING_DISPLAY;

/** The animation choices a motion preset sets, which the player may then change one by one. */
export const MOTION_CUSTOM_FIELDS = [
  "correctAnimation",
  "incorrectAnimation",
  "wordAnimation",
  "caretMotion",
  "streakEffect",
  "progressAnimation",
  "errorFeedback",
  "raceAnimation",
  "backgroundEffect",
] as const satisfies readonly (keyof TypingDisplay)[];
export type MotionCustomization = Pick<TypingDisplay, (typeof MOTION_CUSTOM_FIELDS)[number]>;

/** The typing effects a preset brings along (Settings → Effects). */
export type MotionPresetEffects = Pick<
  TypingDisplay,
  "typingEffects" | "typingEffect" | "typingEffectRandom" | "keystrokeEffect"
>;

/**
 * What each motion preset sets. Choosing a preset applies all of it; the player can then
 * override any field. Playful matches the defaults.
 */
export const MOTION_PRESET_SETTINGS: Record<
  MotionLevel,
  { custom: MotionCustomization; effects: MotionPresetEffects }
> = {
  smooth: {
    custom: {
      correctAnimation: "fade",
      incorrectAnimation: "shake",
      wordAnimation: "fade",
      caretMotion: "smooth",
      streakEffect: "glow",
      progressAnimation: "smooth",
      errorFeedback: "subtle",
      raceAnimation: "smooth",
      backgroundEffect: "glow",
    },
    effects: {
      typingEffects: true,
      typingEffect: "shrink-fade",
      typingEffectRandom: false,
      keystrokeEffect: "none",
    },
  },
  playful: {
    custom: {
      correctAnimation: d.correctAnimation,
      incorrectAnimation: d.incorrectAnimation,
      wordAnimation: d.wordAnimation,
      caretMotion: d.caretMotion,
      streakEffect: d.streakEffect,
      progressAnimation: d.progressAnimation,
      errorFeedback: d.errorFeedback,
      raceAnimation: d.raceAnimation,
      backgroundEffect: d.backgroundEffect,
    },
    effects: {
      typingEffects: d.typingEffects,
      typingEffect: d.typingEffect,
      typingEffectRandom: d.typingEffectRandom,
      keystrokeEffect: d.keystrokeEffect,
    },
  },
  calm: {
    custom: {
      correctAnimation: "fade",
      incorrectAnimation: "flash",
      wordAnimation: "none",
      caretMotion: "smooth",
      streakEffect: "none",
      progressAnimation: "smooth",
      errorFeedback: "subtle",
      raceAnimation: "smooth",
      backgroundEffect: "none",
    },
    effects: {
      typingEffects: true,
      typingEffect: "shrink-fade",
      typingEffectRandom: false,
      keystrokeEffect: "none",
    },
  },
  energetic: {
    custom: {
      correctAnimation: "pop",
      incorrectAnimation: "shake",
      wordAnimation: "slide",
      caretMotion: "smooth",
      streakEffect: "confetti",
      progressAnimation: "spring",
      errorFeedback: "shake",
      raceAnimation: "sprint",
      backgroundEffect: "particles",
    },
    effects: {
      typingEffects: true,
      typingEffect: "fly-away",
      typingEffectRandom: false,
      keystrokeEffect: "impact",
    },
  },
  retro: {
    custom: {
      correctAnimation: "pop",
      incorrectAnimation: "glitch",
      wordAnimation: "pop",
      caretMotion: "blink",
      streakEffect: "pop",
      progressAnimation: "instant",
      errorFeedback: "flash",
      raceAnimation: "bouncy",
      backgroundEffect: "none",
    },
    effects: {
      typingEffects: true,
      typingEffect: "particle-dissolve",
      typingEffectRandom: false,
      keystrokeEffect: "bounce",
    },
  },
  minimal: {
    custom: {
      correctAnimation: "fade",
      incorrectAnimation: "flash",
      wordAnimation: "none",
      caretMotion: "smooth",
      streakEffect: "none",
      progressAnimation: "instant",
      errorFeedback: "subtle",
      raceAnimation: "minimal",
      backgroundEffect: "none",
    },
    effects: {
      typingEffects: false,
      typingEffect: "shrink-fade",
      typingEffectRandom: false,
      keystrokeEffect: "none",
    },
  },
  cyber: {
    custom: {
      correctAnimation: "dissolve",
      incorrectAnimation: "glitch",
      wordAnimation: "fade",
      caretMotion: "pulse",
      streakEffect: "glow",
      progressAnimation: "smooth",
      errorFeedback: "flash",
      raceAnimation: "sprint",
      backgroundEffect: "glow",
    },
    effects: {
      typingEffects: true,
      typingEffect: "glitch",
      typingEffectRandom: false,
      keystrokeEffect: "glow",
    },
  },
  float: {
    custom: {
      correctAnimation: "float",
      incorrectAnimation: "bounce",
      wordAnimation: "fade",
      caretMotion: "smooth",
      streakEffect: "glow",
      progressAnimation: "smooth",
      errorFeedback: "subtle",
      raceAnimation: "smooth",
      backgroundEffect: "particles",
    },
    effects: {
      typingEffects: true,
      typingEffect: "smoke-fade",
      typingEffectRandom: false,
      keystrokeEffect: "none",
    },
  },
  off: {
    custom: {
      correctAnimation: "fade",
      incorrectAnimation: "flash",
      wordAnimation: "none",
      caretMotion: "static",
      streakEffect: "none",
      progressAnimation: "instant",
      errorFeedback: "none",
      raceAnimation: "instant",
      backgroundEffect: "none",
    },
    effects: {
      typingEffects: false,
      typingEffect: d.typingEffect,
      typingEffectRandom: false,
      keystrokeEffect: "none",
    },
  },
};

/**
 * Documents saved before a field existed get it from the preset they chose, so a Calm
 * player keeps a calm test instead of picking up the Playful defaults.
 */
function fillFromPreset(stored: unknown): unknown {
  if (typeof stored !== "object" || stored === null || Array.isArray(stored)) return stored;
  const record = stored as Record<string, unknown>;
  const level = MOTION_LEVELS.find((motion) => motion === record.motion);
  if (!level) return stored;
  const preset = MOTION_PRESET_SETTINGS[level].custom;
  const filled: Record<string, unknown> = { ...record };
  for (const key of MOTION_CUSTOM_FIELDS) {
    if (!(key in filled)) filled[key] = preset[key];
  }
  return filled;
}

/** Parses a stored document: every missing or invalid field falls back to its default. */
export const typingDisplaySchema = z.preprocess(
  fillFromPreset,
  z
    .object({
      theme: fields.theme.catch(d.theme),
      accent: fields.accent.catch(d.accent),
      font: fields.font.catch(d.font),
      fontSize: fields.fontSize.catch(d.fontSize),
      lineHeight: fields.lineHeight.catch(d.lineHeight),
      fontWeight: fields.fontWeight.catch(d.fontWeight),
      letterSpacing: fields.letterSpacing.catch(d.letterSpacing),
      wordSpacing: fields.wordSpacing.catch(d.wordSpacing),
      visibleLines: fields.visibleLines.catch(d.visibleLines),
      textWidth: fields.textWidth.catch(d.textWidth),
      motion: fields.motion.catch(d.motion),
      correctAnimation: fields.correctAnimation.catch(d.correctAnimation),
      incorrectAnimation: fields.incorrectAnimation.catch(d.incorrectAnimation),
      wordAnimation: fields.wordAnimation.catch(d.wordAnimation),
      caretMotion: fields.caretMotion.catch(d.caretMotion),
      streakEffect: fields.streakEffect.catch(d.streakEffect),
      progressAnimation: fields.progressAnimation.catch(d.progressAnimation),
      errorFeedback: fields.errorFeedback.catch(d.errorFeedback),
      backgroundEffect: fields.backgroundEffect.catch(d.backgroundEffect),
      motionIntensity: fields.motionIntensity.catch(d.motionIntensity),
      reducedMotion: fields.reducedMotion.catch(d.reducedMotion),
      particleEffects: fields.particleEffects.catch(d.particleEffects),
      caretBlink: fields.caretBlink.catch(d.caretBlink),
      caretEffect: fields.caretEffect.catch(d.caretEffect),
      caretFx: fields.caretFx.catch(d.caretFx),
      caretFxAuto: fields.caretFxAuto.catch(d.caretFxAuto),
      celebrate: fields.celebrate.catch(d.celebrate),
      celebrateEffects: fields.celebrateEffects.catch(d.celebrateEffects),
      celebrateIntensity: fields.celebrateIntensity.catch(d.celebrateIntensity),
      celebrateDuration: fields.celebrateDuration.catch(d.celebrateDuration),
      celebrateRecords: fields.celebrateRecords.catch(d.celebrateRecords),
      caretFxLevel: fields.caretFxLevel.catch(d.caretFxLevel),
      caretFxThresholds: fields.caretFxThresholds.catch(d.caretFxThresholds),
      caretFxIntensity: fields.caretFxIntensity.catch(d.caretFxIntensity),
      backgroundPattern: fields.backgroundPattern.catch(d.backgroundPattern),
      patternStyle: fields.patternStyle.catch(d.patternStyle),
      patternStrength: fields.patternStrength.catch(d.patternStrength),
      showTimer: fields.showTimer.catch(d.showTimer),
      showWpm: fields.showWpm.catch(d.showWpm),
      showAccuracy: fields.showAccuracy.catch(d.showAccuracy),
      showStreak: fields.showStreak.catch(d.showStreak),
      showProgress: fields.showProgress.catch(d.showProgress),
      showKeyboard: fields.showKeyboard.catch(d.showKeyboard),
      paceCaret: fields.paceCaret.catch(d.paceCaret),
      fingerColors: fields.fingerColors.catch(d.fingerColors),
      raceCharacter: fields.raceCharacter.catch(d.raceCharacter),
      raceSkin: fields.raceSkin.catch(d.raceSkin),
      raceAnimation: fields.raceAnimation.catch(d.raceAnimation),
      raceTrail: fields.raceTrail.catch(d.raceTrail),
      raceDust: fields.raceDust.catch(d.raceDust),
      raceSpeedLines: fields.raceSpeedLines.catch(d.raceSpeedLines),
      typingEffects: fields.typingEffects.catch(d.typingEffects),
      typingEffect: fields.typingEffect.catch(d.typingEffect),
      typingEffectRandom: fields.typingEffectRandom.catch(d.typingEffectRandom),
      typingEffectSpeed: fields.typingEffectSpeed.catch(d.typingEffectSpeed),
      typingEffectIntensity: fields.typingEffectIntensity.catch(d.typingEffectIntensity),
      particleDensity: fields.particleDensity.catch(d.particleDensity),
      keystrokeEffect: fields.keystrokeEffect.catch(d.keystrokeEffect),
      rivalEffects: fields.rivalEffects.catch(d.rivalEffects),
      handAnimation: fields.handAnimation.catch(d.handAnimation),
      handTone: fields.handTone.catch(d.handTone),
      handSpeed: fields.handSpeed.catch(d.handSpeed),
      handIntensity: fields.handIntensity.catch(d.handIntensity),
      handSmoothness: fields.handSmoothness.catch(d.handSmoothness),
      appearance: appearanceSchema,
    })
    .catch(d),
);

/** A change to some fields (strict: unknown or invalid fields are rejected, not repaired). */
export const typingDisplayPatchSchema = z.object(fields).partial().strict();
export type TypingDisplayPatch = z.infer<typeof typingDisplayPatchSchema>;

/** The effect a player's rivals see on their characters (see `RaceEffect`). */
export function raceEffectOf(display: TypingDisplay): RaceEffect {
  if (!display.typingEffects) return "none";
  return display.typingEffectRandom ? "random" : display.typingEffect;
}
