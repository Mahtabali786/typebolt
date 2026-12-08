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
] as const;
export type TypingEffect = (typeof TYPING_EFFECTS)[number];

/** Motion on the typed character itself: pop (the classic), bounce, a wave, a glow, an impact. */
export const KEYSTROKE_EFFECTS = ["pop", "bounce", "wave", "glow", "impact", "none"] as const;
export type KeystrokeEffect = (typeof KEYSTROKE_EFFECTS)[number];

/**
 * The effect other racers see on a player's characters: their chosen effect, "random" (each
 * character's effect then follows from its position, so every screen shows the same one) or
 * "none" when they turned effects off.
 */
export type RaceEffect = TypingEffect | "random" | "none";

/** Playful: springy, bouncy. Calm: short eases. Off: no animation (also forced by reduced motion). */
export const MOTION_LEVELS = ["playful", "calm", "off"] as const;
export type MotionLevel = (typeof MOTION_LEVELS)[number];

export const TYPING_DISPLAY_LIMITS = {
  fontSize: { min: 16, max: 40 },
  lineHeight: { min: 1.3, max: 2.4 },
  visibleLines: { min: 2, max: 6 },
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
  /**
   * Gentle effects (reduced motion): characters fade where they are, with no movement or
   * particles. Always applied when the system asks for reduced motion.
   */
  gentleEffects: z.boolean(),
  /** Show other racers' effects where their carets pass in a race. */
  rivalEffects: z.boolean(),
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
  typingEffects: true,
  typingEffect: "particle-dissolve",
  typingEffectRandom: false,
  typingEffectSpeed: 100,
  typingEffectIntensity: 60,
  particleDensity: 50,
  keystrokeEffect: "pop",
  gentleEffects: false,
  rivalEffects: true,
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
    typingEffects: fields.typingEffects.catch(d.typingEffects),
    typingEffect: fields.typingEffect.catch(d.typingEffect),
    typingEffectRandom: fields.typingEffectRandom.catch(d.typingEffectRandom),
    typingEffectSpeed: fields.typingEffectSpeed.catch(d.typingEffectSpeed),
    typingEffectIntensity: fields.typingEffectIntensity.catch(d.typingEffectIntensity),
    particleDensity: fields.particleDensity.catch(d.particleDensity),
    keystrokeEffect: fields.keystrokeEffect.catch(d.keystrokeEffect),
    gentleEffects: fields.gentleEffects.catch(d.gentleEffects),
    rivalEffects: fields.rivalEffects.catch(d.rivalEffects),
  })
  .catch(d);

/** A change to some fields (strict: unknown or invalid fields are rejected, not repaired). */
export const typingDisplayPatchSchema = z.object(fields).partial().strict();
export type TypingDisplayPatch = z.infer<typeof typingDisplayPatchSchema>;

/** The effect a player's rivals see on their characters (see `RaceEffect`). */
export function raceEffectOf(display: TypingDisplay): RaceEffect {
  if (!display.typingEffects) return "none";
  return display.typingEffectRandom ? "random" : display.typingEffect;
}
