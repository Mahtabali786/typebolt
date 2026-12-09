/**
 * Every sound the typing test can make, as synthesis recipes. There are no audio files: each
 * recipe is rendered once into a short buffer in the browser (`engine.ts`) and replayed from
 * memory, which keeps playback instant. The names describe the character each recipe aims
 * for; they are modelled sounds, not recordings of those keyboards.
 *
 * A recipe is a few layers started together or just after each other:
 *   noise  a filtered noise burst (the click, the clack, the thock's body)
 *   tone   a short pitched tone (the case resonance, a beep, a bell), optionally gliding
 */

export interface NoiseLayer {
  kind: "noise";
  /** Filter centre (bandpass) or cut-off (lowpass/highpass), Hz. */
  freq: number;
  q: number;
  /** Seconds to fade to silence. */
  decay: number;
  gain: number;
  delay?: number;
  filter?: "bandpass" | "lowpass" | "highpass";
}

export interface ToneLayer {
  kind: "tone";
  freq: number;
  /** Glides to this frequency over the decay. */
  glide?: number;
  decay: number;
  gain: number;
  wave?: OscillatorType;
  delay?: number;
}

export type Layer = NoiseLayer | ToneLayer;

export interface Recipe {
  label: string;
  layers: Layer[];
  /** The Enter key of this keyboard, when it sounds different (a typewriter's bell). */
  enter?: Layer[];
}

const n = (
  freq: number,
  q: number,
  decay: number,
  gain: number,
  delay = 0,
  filter: NoiseLayer["filter"] = "bandpass",
): NoiseLayer => ({ kind: "noise", freq, q, decay, gain, delay, filter });

const t = (
  freq: number,
  decay: number,
  gain: number,
  wave: OscillatorType = "sine",
  delay = 0,
  glide?: number,
): ToneLayer => ({ kind: "tone", freq, decay, gain, wave, delay, ...(glide && { glide }) });

const BELL = [t(2093, 0.9, 0.22), t(4186, 0.6, 0.07)];

// --- Keyboards ------------------------------------------------------------------------------

export const KEYBOARD_GROUPS = {
  Mechanical: [
    "cherry-mx-red",
    "cherry-mx-blue",
    "cherry-mx-brown",
    "cherry-mx-black",
    "gateron-red",
    "kailh-box-white",
    "holy-panda",
    "custom-mechanical",
  ],
  Typewriter: [
    "classic-typewriter",
    "vintage-typewriter",
    "royal-typewriter",
    "underwood-typewriter",
    "electric-typewriter",
    "soft-typewriter",
    "heavy-typewriter",
    "bell-typewriter",
  ],
  Modern: [
    "macbook",
    "laptop-chiclet",
    "scissor-switch",
    "low-profile-mechanical",
    "silent-laptop",
    "soft-membrane",
    "office-keyboard",
  ],
  Retro: [
    "ibm-model-m",
    "commodore-64",
    "retro-computer",
    "vintage-terminal",
    "eight-bit",
    "arcade-buttons",
  ],
  "Gaming & futuristic": [
    "gaming-mechanical",
    "sci-fi-interface",
    "cyberpunk",
    "digital-click",
    "futuristic-touch",
    "laser-tap",
    "robotic-click",
  ],
  "Natural & creative": [
    "wooden-tap",
    "soft-plastic",
    "glass-tap",
    "ceramic-click",
    "rubber-dome",
    "finger-tap",
    "soft-touch",
  ],
} as const;

export type KeyboardSound = (typeof KEYBOARD_GROUPS)[keyof typeof KEYBOARD_GROUPS][number];
export const KEYBOARD_SOUNDS: KeyboardSound[] = Object.values(KEYBOARD_GROUPS).flat();

export const KEYBOARD_RECIPES: Record<KeyboardSound, Recipe> = {
  // A light linear switch: soft clack, gentle bottom-out, quiet upstroke.
  "cherry-mx-red": {
    label: "Cherry MX Red",
    layers: [
      n(2400, 1.2, 0.025, 0.5),
      n(900, 0.8, 0.045, 0.35, 0, "lowpass"),
      t(180, 0.04, 0.22),
      n(2600, 1.5, 0.015, 0.1, 0.075),
    ],
  },
  // Clicky: a sharp double click from the click jacket.
  "cherry-mx-blue": {
    label: "Cherry MX Blue",
    layers: [
      n(4200, 2, 0.012, 0.75),
      n(5200, 3, 0.01, 0.55, 0.012),
      n(1200, 1, 0.04, 0.3),
      t(220, 0.03, 0.18),
    ],
  },
  // Tactile: a small bump, then the clack.
  "cherry-mx-brown": {
    label: "Cherry MX Brown",
    layers: [
      n(1800, 2, 0.01, 0.2),
      n(3000, 1.5, 0.02, 0.55, 0.008),
      n(1100, 1, 0.04, 0.32, 0.008),
      t(200, 0.035, 0.2, "sine", 0.008),
    ],
  },
  // A heavy linear: lower and fuller.
  "cherry-mx-black": {
    label: "Cherry MX Black",
    layers: [n(1800, 1, 0.03, 0.45), n(600, 0.8, 0.06, 0.42, 0, "lowpass"), t(140, 0.06, 0.3)],
  },
  "gateron-red": {
    label: "Gateron Red",
    layers: [
      n(2800, 1, 0.022, 0.5),
      n(1000, 0.8, 0.04, 0.3, 0, "lowpass"),
      t(200, 0.035, 0.2),
      n(3000, 1.5, 0.012, 0.08, 0.07),
    ],
  },
  // A crisp, bright click bar.
  "kailh-box-white": {
    label: "Kailh Box White",
    layers: [n(5000, 3, 0.008, 0.75), n(3800, 2.5, 0.008, 0.5, 0.006), n(1400, 1, 0.03, 0.25)],
  },
  // A deep tactile thock.
  "holy-panda": {
    label: "Holy Panda",
    layers: [n(1600, 1.2, 0.03, 0.5), n(500, 0.9, 0.07, 0.48, 0, "lowpass"), t(120, 0.07, 0.34)],
  },
  "custom-mechanical": {
    label: "Custom mechanical",
    layers: [
      n(2200, 1.3, 0.028, 0.5),
      n(750, 0.9, 0.05, 0.4, 0, "lowpass"),
      t(160, 0.05, 0.3),
      n(2500, 1.4, 0.012, 0.1, 0.08),
    ],
  },

  "classic-typewriter": {
    label: "Classic typewriter",
    layers: [
      n(1800, 1, 0.05, 0.7),
      t(110, 0.06, 0.35, "triangle"),
      n(600, 0.7, 0.08, 0.3, 0.01, "lowpass"),
    ],
    enter: [n(700, 0.5, 0.28, 0.3, 0, "lowpass"), n(1800, 1, 0.05, 0.5, 0.22), ...BELL],
  },
  "vintage-typewriter": {
    label: "Vintage typewriter",
    layers: [
      n(1400, 0.8, 0.06, 0.65),
      t(95, 0.07, 0.35, "triangle"),
      n(3000, 4, 0.02, 0.25, 0.015),
    ],
  },
  "royal-typewriter": {
    label: "Royal typewriter",
    layers: [n(2000, 1.2, 0.045, 0.7), t(130, 0.05, 0.3, "triangle"), t(2400, 0.03, 0.05)],
  },
  "underwood-typewriter": {
    label: "Underwood typewriter",
    layers: [n(1200, 0.8, 0.07, 0.75), t(85, 0.09, 0.45, "triangle"), n(2600, 3, 0.015, 0.2, 0.02)],
  },
  "electric-typewriter": {
    label: "Electric typewriter",
    layers: [n(2600, 1.5, 0.025, 0.5), t(160, 0.04, 0.12, "square"), t(60, 0.06, 0.15)],
  },
  "soft-typewriter": {
    label: "Soft typewriter",
    layers: [n(1500, 1, 0.04, 0.4), t(120, 0.05, 0.2, "triangle")],
  },
  "heavy-typewriter": {
    label: "Heavy typewriter",
    layers: [
      n(1000, 0.7, 0.09, 0.8),
      t(70, 0.12, 0.5, "triangle"),
      n(400, 0.6, 0.12, 0.38, 0, "lowpass"),
    ],
  },
  "bell-typewriter": {
    label: "Typewriter with bell",
    layers: [
      n(1700, 1, 0.05, 0.68),
      t(105, 0.06, 0.35, "triangle"),
      n(650, 0.7, 0.08, 0.3, 0.01, "lowpass"),
    ],
    enter: [n(700, 0.5, 0.3, 0.3, 0, "lowpass"), n(1700, 1, 0.05, 0.5, 0.24), ...BELL],
  },

  macbook: { label: "MacBook keyboard", layers: [n(3500, 1.8, 0.012, 0.35), t(300, 0.015, 0.1)] },
  "laptop-chiclet": {
    label: "Laptop chiclet",
    layers: [n(3000, 1.5, 0.015, 0.4), n(1200, 1, 0.02, 0.2)],
  },
  "scissor-switch": {
    label: "Scissor switch",
    layers: [n(4000, 2, 0.01, 0.4), t(260, 0.02, 0.14)],
  },
  "low-profile-mechanical": {
    label: "Low-profile mechanical",
    layers: [n(3300, 1.6, 0.018, 0.5), n(1100, 1, 0.03, 0.3), t(210, 0.025, 0.18)],
  },
  "silent-laptop": { label: "Silent laptop", layers: [n(2000, 1, 0.015, 0.16)] },
  "soft-membrane": {
    label: "Soft membrane",
    layers: [n(1500, 0.8, 0.03, 0.3), t(240, 0.03, 0.18)],
  },
  "office-keyboard": {
    label: "Office keyboard",
    layers: [n(2200, 1, 0.03, 0.45), n(800, 0.8, 0.04, 0.3, 0, "lowpass")],
  },

  // Buckling spring: the snap, a ringing spring, then the bottom-out.
  "ibm-model-m": {
    label: "IBM Model M",
    layers: [
      n(3200, 2.5, 0.015, 0.8),
      t(1900, 0.05, 0.06, "sine", 0, 1700),
      n(900, 0.8, 0.06, 0.45, 0.01),
      t(150, 0.05, 0.28, "sine", 0.01),
    ],
  },
  "commodore-64": {
    label: "Commodore 64",
    layers: [n(2400, 1.5, 0.03, 0.55), t(330, 0.03, 0.14, "square")],
  },
  "retro-computer": {
    label: "Retro computer",
    layers: [n(2600, 1.4, 0.025, 0.5), t(180, 0.04, 0.25)],
  },
  "vintage-terminal": {
    label: "Vintage terminal",
    layers: [
      n(1900, 1.2, 0.035, 0.5),
      t(140, 0.05, 0.28, "triangle"),
      t(1000, 0.02, 0.04, "square"),
    ],
  },
  "eight-bit": { label: "8-bit keyboard", layers: [t(880, 0.05, 0.2, "square", 0, 660)] },
  "arcade-buttons": {
    label: "Arcade buttons",
    layers: [n(6000, 4, 0.006, 0.55), t(220, 0.05, 0.3), n(600, 0.8, 0.05, 0.3, 0, "lowpass")],
  },

  "gaming-mechanical": {
    label: "Gaming mechanical",
    layers: [n(3600, 1.8, 0.016, 0.6), n(1300, 1, 0.035, 0.35), t(230, 0.03, 0.22)],
  },
  "sci-fi-interface": {
    label: "Sci-fi interface",
    layers: [t(1200, 0.06, 0.16, "sine", 0, 1800), n(5000, 3, 0.01, 0.2)],
  },
  cyberpunk: {
    label: "Cyberpunk",
    layers: [t(600, 0.05, 0.12, "sawtooth", 0, 300), n(4500, 3, 0.01, 0.3)],
  },
  "digital-click": { label: "Digital click", layers: [t(2000, 0.012, 0.22, "square")] },
  "futuristic-touch": {
    label: "Futuristic touch",
    layers: [t(1500, 0.08, 0.14, "sine", 0, 2200), t(3000, 0.04, 0.05)],
  },
  "laser-tap": { label: "Laser tap", layers: [t(2400, 0.07, 0.18, "sine", 0, 600)] },
  "robotic-click": {
    label: "Robotic click",
    layers: [
      t(400, 0.02, 0.2, "square"),
      n(3000, 2, 0.015, 0.35),
      t(800, 0.015, 0.08, "square", 0.02),
    ],
  },

  "wooden-tap": {
    label: "Wooden tap",
    layers: [t(520, 0.05, 0.38), n(1100, 4, 0.03, 0.3)],
  },
  "soft-plastic": {
    label: "Soft plastic",
    layers: [n(2200, 1.5, 0.02, 0.35), t(400, 0.02, 0.14)],
  },
  "glass-tap": {
    label: "Glass tap",
    layers: [t(2800, 0.15, 0.16), t(4300, 0.1, 0.07), n(6000, 4, 0.004, 0.3)],
  },
  "ceramic-click": {
    label: "Ceramic click",
    layers: [t(1900, 0.09, 0.18), n(4000, 3, 0.008, 0.4)],
  },
  "rubber-dome": {
    label: "Rubber dome",
    layers: [n(900, 0.7, 0.035, 0.35, 0, "lowpass"), t(180, 0.04, 0.2)],
  },
  "finger-tap": {
    label: "Finger tap",
    layers: [n(700, 0.7, 0.025, 0.35, 0, "lowpass"), t(150, 0.03, 0.18)],
  },
  "soft-touch": { label: "Soft touch", layers: [n(1200, 0.8, 0.02, 0.2, 0, "lowpass")] },
};

// --- Return sounds and effects ---------------------------------------------------------------

export const ENTER_SOUNDS = [
  "mechanical-return",
  "typewriter-return",
  "deep-thock",
  "heavy-clunk",
  "soft-click",
  "double-click",
  "digital-beep",
  "retro-beep",
  "wooden-knock",
  "metallic-click",
  "rubber-thump",
  "sci-fi-confirm",
  "glass-tap-return",
  "muted-return",
  "silent",
] as const;
export type EnterSound = (typeof ENTER_SOUNDS)[number];

export const ENTER_RECIPES: Record<EnterSound, Recipe> = {
  "mechanical-return": {
    label: "Mechanical return",
    layers: [n(1500, 1, 0.05, 0.6), t(110, 0.08, 0.4), n(2000, 1.4, 0.015, 0.15, 0.09)],
  },
  "typewriter-return": {
    label: "Typewriter return",
    layers: [n(700, 0.5, 0.3, 0.3, 0, "lowpass"), n(1800, 1, 0.05, 0.5, 0.24), ...BELL],
  },
  "deep-thock": {
    label: "Deep thock",
    layers: [t(90, 0.1, 0.55), n(400, 0.7, 0.08, 0.4, 0, "lowpass")],
  },
  "heavy-clunk": {
    label: "Heavy clunk",
    layers: [n(600, 0.6, 0.12, 0.7, 0, "lowpass"), t(70, 0.14, 0.5)],
  },
  "soft-click": { label: "Soft click", layers: [n(2500, 1.5, 0.02, 0.3)] },
  "double-click": {
    label: "Double click",
    layers: [n(3500, 2, 0.012, 0.5), n(3500, 2, 0.012, 0.42, 0.07)],
  },
  "digital-beep": { label: "Digital beep", layers: [t(1046, 0.12, 0.2, "square")] },
  "retro-beep": {
    label: "Retro beep",
    layers: [t(660, 0.08, 0.18, "square"), t(880, 0.08, 0.16, "square", 0.09)],
  },
  "wooden-knock": {
    label: "Wooden knock",
    layers: [t(330, 0.08, 0.42), t(220, 0.1, 0.28), n(900, 3, 0.04, 0.3)],
  },
  "metallic-click": {
    label: "Metallic click",
    layers: [t(3200, 0.06, 0.14), n(5000, 4, 0.01, 0.4), t(4700, 0.04, 0.07)],
  },
  "rubber-thump": {
    label: "Rubber thump",
    layers: [t(120, 0.07, 0.45), n(500, 0.6, 0.05, 0.3, 0, "lowpass")],
  },
  "sci-fi-confirm": {
    label: "Sci-fi confirm",
    layers: [t(880, 0.07, 0.18, "sine", 0, 1320), t(1320, 0.12, 0.16, "sine", 0.07)],
  },
  "glass-tap-return": {
    label: "Glass tap",
    layers: [t(2600, 0.2, 0.18), t(3900, 0.14, 0.08), n(6000, 4, 0.005, 0.3)],
  },
  "muted-return": {
    label: "Muted return",
    layers: [n(900, 0.7, 0.04, 0.25, 0, "lowpass"), t(120, 0.05, 0.2)],
  },
  silent: { label: "Silent", layers: [] },
};

export const EFFECT_SOUNDS = [
  "single-click",
  "double-click-fx",
  "sharp-click",
  "deep-thock-fx",
  "hollow-click",
  "muted-click",
  "crisp-tap",
  "metallic-tap",
  "digital-blip",
  "electronic-beep",
  "soft-pop",
  "bubble-pop",
  "liquid-drop",
  "retro-computer-beep",
  "futuristic-pulse",
] as const;
export type EffectSound = (typeof EFFECT_SOUNDS)[number];

export const EFFECT_RECIPES: Record<EffectSound, Recipe> = {
  "single-click": { label: "Single click", layers: [n(4000, 2, 0.01, 0.5)] },
  "double-click-fx": {
    label: "Double click",
    layers: [n(4000, 2, 0.01, 0.5), n(4000, 2, 0.01, 0.42, 0.06)],
  },
  "sharp-click": { label: "Sharp click", layers: [n(6000, 3, 0.006, 0.7)] },
  "deep-thock-fx": {
    label: "Deep thock",
    layers: [t(110, 0.08, 0.5), n(450, 0.7, 0.06, 0.35, 0, "lowpass")],
  },
  "hollow-click": { label: "Hollow click", layers: [t(700, 0.04, 0.28), n(1500, 6, 0.03, 0.3)] },
  "muted-click": { label: "Muted click", layers: [n(1200, 0.8, 0.02, 0.25, 0, "lowpass")] },
  "crisp-tap": { label: "Crisp tap", layers: [n(5000, 2, 0.008, 0.5), t(1800, 0.01, 0.08)] },
  "metallic-tap": {
    label: "Metallic tap",
    layers: [t(3400, 0.08, 0.12), t(5100, 0.05, 0.06), n(5500, 4, 0.006, 0.3)],
  },
  "digital-blip": { label: "Digital blip", layers: [t(1500, 0.04, 0.2, "square")] },
  "electronic-beep": { label: "Electronic beep", layers: [t(180, 0.1, 0.22, "square", 0, 150)] },
  "soft-pop": { label: "Soft pop", layers: [t(500, 0.05, 0.32, "sine", 0, 900)] },
  "bubble-pop": { label: "Bubble pop", layers: [t(300, 0.06, 0.32, "sine", 0, 1100)] },
  "liquid-drop": { label: "Liquid drop", layers: [t(1400, 0.08, 0.3, "sine", 0, 500)] },
  "retro-computer-beep": {
    label: "Retro computer beep",
    layers: [t(1000, 0.08, 0.18, "square")],
  },
  "futuristic-pulse": {
    label: "Futuristic pulse",
    layers: [t(220, 0.15, 0.22, "triangle", 0, 330), t(440, 0.12, 0.1, "sine", 0, 660)],
  },
};

/** Any sound a key can be given: its keyboard's own, a return sound or an effect. */
export type SoundChoice = "keyboard" | EnterSound | EffectSound;

export function recipeOf(choice: Exclude<SoundChoice, "keyboard">): Recipe {
  return (
    (ENTER_RECIPES as Record<string, Recipe>)[choice] ??
    (EFFECT_RECIPES as Record<string, Recipe>)[choice] ??
    ENTER_RECIPES.silent
  );
}

export function soundLabel(choice: SoundChoice | KeyboardSound): string {
  if (choice === "keyboard") return "Keyboard sound";
  return (
    (KEYBOARD_RECIPES as Record<string, Recipe>)[choice]?.label ??
    recipeOf(choice as Exclude<SoundChoice, "keyboard">).label
  );
}
