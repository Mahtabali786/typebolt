import { z } from "zod";

/**
 * Appearance & experience: the site-wide theme, the background scene, interactive visual
 * effects, typing ambience and race effects. Stored with the typing display settings
 * (`display.appearance`), so it syncs with the account like the rest, and repaired field
 * by field on read so an older or broken document never breaks the page.
 */

/** "default" keeps the site's own light/dark look (and the Light/Dark/System choice). */
export const APP_THEMES = [
  "default",
  "midnight-pro",
  "deep-ocean",
  "obsidian",
  "forest",
  "warm-espresso",
  "paper-white",
  "soft-sage",
  "cyber-arena",
] as const;
export type AppTheme = (typeof APP_THEMES)[number];

/** Which themes are dark (they set the `dark` class, so `dark:` styles follow). */
export const APP_THEME_SCHEME: Record<Exclude<AppTheme, "default">, "light" | "dark"> = {
  "midnight-pro": "dark",
  "deep-ocean": "dark",
  obsidian: "dark",
  forest: "dark",
  "warm-espresso": "dark",
  "paper-white": "light",
  "soft-sage": "light",
  "cyber-arena": "dark",
};

export const BACKGROUND_SCENES = [
  "none",
  "snowfall",
  "particles",
  "aurora",
  "liquid-waves",
  "starfield",
  "fireflies",
  "rainfall",
  "engineering-grid",
  "perspective-grid",
  "dot-matrix",
  "hex-grid",
  "wireframe-mesh",
  "topographic",
  "concentric-rings",
  "circuit-board",
  "glass",
  "gradient-orbs",
  "mesh-gradient",
  "bokeh",
  "film-grain",
  "holographic",
  "spotlight",
  "neon-trails",
  "digital-rain",
  "retro-pixels",
  "smoke",
  "energy-field",
  "floating-geometry",
  "galaxy",
  "digital-dust",
] as const;
export type BackgroundScene = (typeof BACKGROUND_SCENES)[number];

export const VISUAL_EFFECTS = [
  "cursor-glow",
  "mouse-spotlight",
  "parallax",
  "grid-pulse",
  "particle-connections",
  "gradient-breathing",
  "light-sweep",
  "ambient-shimmer",
  "ripples",
  "edge-glow",
  "interactive-waves",
] as const;
export type VisualEffect = (typeof VISUAL_EFFECTS)[number];

/** Typing ambience on top of the typing settings (caret, effects, keystroke motion). */
export const TYPING_AMBIENCE = ["active-line", "progress-trail", "speed-lighting"] as const;
export type TypingAmbience = (typeof TYPING_AMBIENCE)[number];

/** Race effects beyond the track's trails and speed lines (Race settings). */
export const RACE_EFFECTS = [
  "racing-grid",
  "avatar-glow",
  "start-cinematic",
  "finish-illumination",
  "victory-confetti",
  "completion-transition",
] as const;
export type RaceEffectOption = (typeof RACE_EFFECTS)[number];

/** Ready-made combinations; "custom" once anything is changed by hand. */
export const EXPERIENCE_MODES = [
  "performance",
  "balanced",
  "immersive",
  "focus",
  "custom",
] as const;
export type ExperienceMode = (typeof EXPERIENCE_MODES)[number];

export const APPEARANCE_LIMITS = {
  /** Percent. */
  backgroundOpacity: { min: 0, max: 100 },
  intensity: { min: 0, max: 100 },
  speed: { min: 25, max: 200 },
  density: { min: 0, max: 100 },
} as const;

const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const L = APPEARANCE_LIMITS;
const percent = (limits: { min: number; max: number }) =>
  z.number().int().min(limits.min).max(limits.max);
/** A set of options: unknown values are dropped, duplicates removed. */
const optionSet = <T extends readonly [string, ...string[]]>(values: T) =>
  z
    .array(z.unknown())
    .transform((items) => [
      ...new Set(items.filter((item): item is T[number] => values.includes(item as string))),
    ]);

export interface Appearance {
  theme: AppTheme;
  background: BackgroundScene;
  backgroundOpacity: number;
  effects: VisualEffect[];
  typingAmbience: TypingAmbience[];
  raceEffects: RaceEffectOption[];
  intensity: number;
  speed: number;
  density: number;
  /** Custom accent over the theme's own; null uses the theme's. */
  accent: string | null;
  mode: ExperienceMode;
}

type ModeSettings = Omit<Appearance, "theme" | "accent" | "mode">;

/**
 * The experience modes. Performance: nothing moves in the background, nothing follows the
 * pointer. Balanced: the site as it is, with a few quiet race touches. Immersive:
 * a living background and interactive light. Focus: nothing but the text and a lit line.
 */
export const EXPERIENCE_PRESETS: Record<Exclude<ExperienceMode, "custom">, ModeSettings> = {
  performance: {
    background: "none",
    backgroundOpacity: 50,
    effects: [],
    typingAmbience: [],
    raceEffects: [],
    intensity: 30,
    speed: 100,
    density: 0,
  },
  balanced: {
    background: "none",
    backgroundOpacity: 60,
    effects: [],
    typingAmbience: [],
    raceEffects: [
      "avatar-glow",
      "start-cinematic",
      "finish-illumination",
      "victory-confetti",
      "completion-transition",
    ],
    intensity: 50,
    speed: 100,
    density: 50,
  },
  immersive: {
    background: "aurora",
    backgroundOpacity: 80,
    effects: [
      "cursor-glow",
      "parallax",
      "gradient-breathing",
      "light-sweep",
      "ripples",
      "edge-glow",
    ],
    typingAmbience: ["active-line", "progress-trail", "speed-lighting"],
    raceEffects: [...RACE_EFFECTS],
    intensity: 70,
    speed: 100,
    density: 70,
  },
  focus: {
    background: "none",
    backgroundOpacity: 40,
    effects: [],
    typingAmbience: ["active-line"],
    raceEffects: ["start-cinematic"],
    intensity: 25,
    speed: 80,
    density: 0,
  },
};

/** Default: a flat, quiet page (no background layers or light effects), for focused typing. */
export const DEFAULT_APPEARANCE: Appearance = {
  theme: "default",
  accent: null,
  mode: "performance",
  ...EXPERIENCE_PRESETS.performance,
};

const d = DEFAULT_APPEARANCE;

/** Parses a stored document: every missing or invalid field falls back to its default. */
export const appearanceSchema: z.ZodType<Appearance> = z
  .object({
    theme: z.enum(APP_THEMES).catch(d.theme),
    background: z.enum(BACKGROUND_SCENES).catch(d.background),
    backgroundOpacity: percent(L.backgroundOpacity).catch(d.backgroundOpacity),
    effects: optionSet(VISUAL_EFFECTS).catch(d.effects),
    typingAmbience: optionSet(TYPING_AMBIENCE).catch(d.typingAmbience),
    raceEffects: optionSet(RACE_EFFECTS).catch(d.raceEffects),
    intensity: percent(L.intensity).catch(d.intensity),
    speed: percent(L.speed).catch(d.speed),
    density: percent(L.density).catch(d.density),
    accent: z.string().regex(HEX_COLOR).nullable().catch(d.accent),
    mode: z.enum(EXPERIENCE_MODES).catch(d.mode),
  })
  .catch(d);

/** A change as sent by the client: the whole appearance, validated strictly. */
export const appearancePatchSchema = z
  .object({
    theme: z.enum(APP_THEMES),
    background: z.enum(BACKGROUND_SCENES),
    backgroundOpacity: percent(L.backgroundOpacity),
    effects: z.array(z.enum(VISUAL_EFFECTS)),
    typingAmbience: z.array(z.enum(TYPING_AMBIENCE)),
    raceEffects: z.array(z.enum(RACE_EFFECTS)),
    intensity: percent(L.intensity),
    speed: percent(L.speed),
    density: percent(L.density),
    accent: z.string().regex(HEX_COLOR, "Use a colour like #1f7fd1").nullable(),
    mode: z.enum(EXPERIENCE_MODES),
  })
  .strict();

/** The settings of a mode, applied over the current appearance (theme and accent kept). */
export function applyExperienceMode(
  appearance: Appearance,
  mode: Exclude<ExperienceMode, "custom">,
): Appearance {
  return { ...appearance, ...EXPERIENCE_PRESETS[mode], mode };
}
