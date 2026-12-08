import { z } from "zod";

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
] as const;
export type TypingTheme = (typeof TYPING_THEMES)[number];

export const TYPING_FONTS = [
  "jetbrains-mono",
  "fira-code",
  "roboto-mono",
  "ibm-plex-mono",
  "source-code-pro",
  "lexend",
  "nunito",
  "atkinson",
  "serif",
] as const;
export type TypingFont = (typeof TYPING_FONTS)[number];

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
 * Who represents the player on the race track, seen by everyone in the race: their profile
 * picture, or an animated character in the player's own colour.
 */
export const RACE_CHARACTERS = ["runner", "fox", "robot", "rocket", "avatar"] as const;
export type RaceCharacter = (typeof RACE_CHARACTERS)[number];

/**
 * How racers move on this player's screen. Smooth: a natural run cycle. Bouncy: livelier,
 * with squash and stretch. Minimal: characters glide without a run cycle (also what reduced
 * motion and motion "off" give).
 */
export const RACE_ANIMATIONS = ["smooth", "bouncy", "minimal"] as const;
export type RaceAnimation = (typeof RACE_ANIMATIONS)[number];

/** Playful: springy, bouncy. Calm: short eases. Off: no animation (also forced by reduced motion). */
export const MOTION_LEVELS = ["playful", "calm", "off"] as const;
export type MotionLevel = (typeof MOTION_LEVELS)[number];

export const TYPING_DISPLAY_LIMITS = {
  fontSize: { min: 16, max: 40 },
  lineHeight: { min: 1.3, max: 2.4 },
  visibleLines: { min: 2, max: 6 },
} as const;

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
  visibleLines: z
    .number()
    .int()
    .min(TYPING_DISPLAY_LIMITS.visibleLines.min)
    .max(TYPING_DISPLAY_LIMITS.visibleLines.max),
  textWidth: z.enum(TEXT_WIDTHS),
  motion: z.enum(MOTION_LEVELS),
  /** How the caret blinks while waiting (it never blinks mid-typing). */
  caretBlink: z.enum(CARET_BLINKS),
  caretEffect: z.enum(CARET_EFFECTS),
  /** A soft dotted pattern behind the test area. */
  backgroundPattern: z.boolean(),
  showTimer: z.boolean(),
  showWpm: z.boolean(),
  showAccuracy: z.boolean(),
  showStreak: z.boolean(),
  showProgress: z.boolean(),
  /** Keyboard guide keys tinted by the finger that presses them. */
  fingerColors: z.boolean(),
  raceCharacter: z.enum(RACE_CHARACTERS),
  raceAnimation: z.enum(RACE_ANIMATIONS),
  /** Race track effects: the trail of distance covered, dust behind runners, speed lines. */
  raceTrail: z.boolean(),
  raceDust: z.boolean(),
  raceSpeedLines: z.boolean(),
};

export type TypingDisplay = { [K in keyof typeof fields]: z.output<(typeof fields)[K]> };

export const DEFAULT_TYPING_DISPLAY: TypingDisplay = {
  theme: "app",
  accent: null,
  font: "jetbrains-mono",
  fontSize: 24,
  lineHeight: 1.75,
  visibleLines: 3,
  textWidth: "normal",
  motion: "playful",
  caretBlink: "normal",
  caretEffect: "classic",
  backgroundPattern: false,
  showTimer: true,
  showWpm: true,
  showAccuracy: true,
  showStreak: true,
  showProgress: true,
  fingerColors: true,
  raceCharacter: "runner",
  raceAnimation: "smooth",
  raceTrail: true,
  raceDust: true,
  raceSpeedLines: true,
};

const d = DEFAULT_TYPING_DISPLAY;

/** Parses a stored document: every missing or invalid field falls back to its default. */
export const typingDisplaySchema = z
  .object({
    theme: fields.theme.catch(d.theme),
    accent: fields.accent.catch(d.accent),
    font: fields.font.catch(d.font),
    fontSize: fields.fontSize.catch(d.fontSize),
    lineHeight: fields.lineHeight.catch(d.lineHeight),
    visibleLines: fields.visibleLines.catch(d.visibleLines),
    textWidth: fields.textWidth.catch(d.textWidth),
    motion: fields.motion.catch(d.motion),
    caretBlink: fields.caretBlink.catch(d.caretBlink),
    caretEffect: fields.caretEffect.catch(d.caretEffect),
    backgroundPattern: fields.backgroundPattern.catch(d.backgroundPattern),
    showTimer: fields.showTimer.catch(d.showTimer),
    showWpm: fields.showWpm.catch(d.showWpm),
    showAccuracy: fields.showAccuracy.catch(d.showAccuracy),
    showStreak: fields.showStreak.catch(d.showStreak),
    showProgress: fields.showProgress.catch(d.showProgress),
    fingerColors: fields.fingerColors.catch(d.fingerColors),
    raceCharacter: fields.raceCharacter.catch(d.raceCharacter),
    raceAnimation: fields.raceAnimation.catch(d.raceAnimation),
    raceTrail: fields.raceTrail.catch(d.raceTrail),
    raceDust: fields.raceDust.catch(d.raceDust),
    raceSpeedLines: fields.raceSpeedLines.catch(d.raceSpeedLines),
  })
  .catch(d);

/** A change to some fields (strict: unknown or invalid fields are rejected, not repaired). */
export const typingDisplayPatchSchema = z.object(fields).partial().strict();
export type TypingDisplayPatch = z.infer<typeof typingDisplayPatchSchema>;
