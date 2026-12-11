import {
  EFFECT_SOUNDS,
  ENTER_SOUNDS,
  KEYBOARD_SOUNDS,
  type EffectSound,
  type KeyboardSound,
  type SoundChoice,
} from "./catalog";

/**
 * Sound settings. Kept on this device (they are about its speakers), never with the visual
 * theme: changing the look never changes the sound.
 */

export const SOUND_KEYS = [
  "char",
  "space",
  "enter",
  "backspace",
  "shift",
  "tab",
  "capslock",
  "escape",
  "arrows",
] as const;
export type SoundKey = (typeof SOUND_KEYS)[number];

export const SOUND_KEY_LABEL: Record<SoundKey, string> = {
  char: "Letters and symbols",
  space: "Space",
  enter: "Enter",
  backspace: "Backspace",
  shift: "Shift",
  tab: "Tab",
  capslock: "Caps Lock",
  escape: "Escape",
  arrows: "Arrow keys",
};

export interface KeySound {
  on: boolean;
  sound: SoundChoice;
  /** 0–100, on top of the master volume. */
  volume: number;
}

export interface SoundSettings {
  keyboard: KeyboardSound;
  /** 0–100. */
  master: number;
  /** Semitones, −12 to +12. */
  pitch: number;
  /** 0–100: how hard and bright the keys sound (50 is as recorded). */
  intensity: number;
  /** 0–100: how much each press differs from the last. */
  variation: number;
  /** Mutes everything without losing the other choices. */
  silent: boolean;
  /** Correct characters: the key's own sound, or an effect. */
  correct: "key" | EffectSound;
  /** Mistyped characters: the key's own sound, or an effect. */
  incorrect: "key" | EffectSound;
  /** A held key repeating: a softer press each time, or silence. */
  hold: boolean;
  completion: "off" | EffectSound | (typeof ENTER_SOUNDS)[number];
  /** Races: countdown beeps, a pop when you overtake someone, a chime at the finish. */
  race: boolean;
  keys: Record<SoundKey, KeySound>;
}

const key = (sound: SoundChoice, volume = 100): KeySound => ({ on: true, sound, volume });

export const DEFAULT_SOUND: SoundSettings = {
  keyboard: "classic-typewriter",
  master: 50,
  pitch: 0,
  intensity: 50,
  variation: 40,
  silent: false,
  correct: "key",
  incorrect: "electronic-beep",
  hold: true,
  completion: "sci-fi-confirm",
  race: false,
  keys: {
    char: key("keyboard"),
    space: key("keyboard"),
    enter: key("mechanical-return"),
    backspace: key("keyboard", 85),
    shift: key("keyboard", 60),
    tab: key("keyboard", 70),
    capslock: key("keyboard", 70),
    escape: key("keyboard", 70),
    arrows: key("keyboard", 60),
  },
};

export const SOUND_LIMITS = {
  pitch: { min: -12, max: 12 },
} as const;

const CHOICES = new Set<string>(["keyboard", ...ENTER_SOUNDS, ...EFFECT_SOUNDS]);
const EFFECTS = new Set<string>(EFFECT_SOUNDS);
const COMPLETIONS = new Set<string>(["off", ...EFFECT_SOUNDS, ...ENTER_SOUNDS]);

const percent = (value: unknown, fallback: number) =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.round(Math.min(100, Math.max(0, value)))
    : fallback;
const bool = (value: unknown, fallback: boolean) => (typeof value === "boolean" ? value : fallback);

/** The old three styles, before the library. */
const LEGACY_STYLE: Record<string, KeyboardSound> = {
  click: "cherry-mx-brown",
  soft: "soft-membrane",
  typewriter: "classic-typewriter",
};

/**
 * Stored sound settings, repaired field by field (never trusted). Also reads the settings
 * this device kept before the library: one style, a 0–1 volume and an error-sound switch.
 */
export function repairSound(
  stored: unknown,
  legacy?: { soundStyle?: unknown; soundVolume?: unknown; errorSound?: unknown },
): SoundSettings {
  const raw = (stored ?? {}) as Partial<Record<keyof SoundSettings, unknown>>;
  const d = DEFAULT_SOUND;
  const legacyKeyboard =
    typeof legacy?.soundStyle === "string" ? LEGACY_STYLE[legacy.soundStyle] : undefined;
  const legacyVolume =
    typeof legacy?.soundVolume === "number" ? legacy.soundVolume * 100 : undefined;
  const storedKeys = (raw.keys ?? {}) as Partial<Record<SoundKey, Partial<KeySound>>>;
  const keys = Object.fromEntries(
    SOUND_KEYS.map((name) => {
      const fallback = d.keys[name];
      const value = storedKeys[name] ?? {};
      return [
        name,
        {
          on: bool(value.on, fallback.on),
          sound:
            typeof value.sound === "string" && CHOICES.has(value.sound)
              ? value.sound
              : fallback.sound,
          volume: percent(value.volume, fallback.volume),
        },
      ];
    }),
  ) as Record<SoundKey, KeySound>;
  return {
    keyboard:
      typeof raw.keyboard === "string" && (KEYBOARD_SOUNDS as string[]).includes(raw.keyboard)
        ? (raw.keyboard as KeyboardSound)
        : (legacyKeyboard ?? d.keyboard),
    master: percent(raw.master, legacyVolume ?? d.master),
    pitch:
      typeof raw.pitch === "number" && Number.isFinite(raw.pitch)
        ? Math.round(Math.min(12, Math.max(-12, raw.pitch)))
        : d.pitch,
    intensity: percent(raw.intensity, d.intensity),
    variation: percent(raw.variation, d.variation),
    silent: bool(raw.silent, d.silent),
    correct:
      typeof raw.correct === "string" && EFFECTS.has(raw.correct)
        ? (raw.correct as EffectSound)
        : "key",
    incorrect:
      typeof raw.incorrect === "string" && (raw.incorrect === "key" || EFFECTS.has(raw.incorrect))
        ? (raw.incorrect as SoundSettings["incorrect"])
        : legacy?.errorSound === false
          ? "key"
          : d.incorrect,
    hold: bool(raw.hold, d.hold),
    race: bool(raw.race, d.race),
    completion:
      typeof raw.completion === "string" && COMPLETIONS.has(raw.completion)
        ? (raw.completion as SoundSettings["completion"])
        : d.completion,
    keys,
  };
}

/** The key's name, from `code` when a browser or tool leaves `key` empty. */
export function keyName(event: { key: string; code: string }): string {
  if (event.key && event.key !== "Unidentified") return event.key;
  if (/^Shift(Left|Right)$/.test(event.code)) return "Shift";
  return event.code;
}

/** The sound key for a keyboard key (`KeyboardEvent.key`), or null for keys that type. */
export function soundKeyOf(key: string): SoundKey | null {
  switch (key) {
    case "Enter":
      return "enter";
    case "Backspace":
    case "Delete":
      return "backspace";
    case "Shift":
      return "shift";
    case "Tab":
      return "tab";
    case "CapsLock":
      return "capslock";
    case "Escape":
      return "escape";
    case "ArrowLeft":
    case "ArrowRight":
    case "ArrowUp":
    case "ArrowDown":
      return "arrows";
    default:
      return null;
  }
}
