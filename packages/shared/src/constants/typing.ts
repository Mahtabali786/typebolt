export const TEST_MODES = ["time", "words", "quote", "code"] as const;
export type TestMode = (typeof TEST_MODES)[number];

/** Preset durations (seconds) offered in the test toolbar. */
export const TIME_PRESETS_SECONDS = [15, 30, 60, 120] as const;

/** Extended durations available as stamina tests. */
export const STAMINA_PRESETS_SECONDS = [180, 300, 600] as const;

export const CUSTOM_DURATION_LIMITS_SECONDS = { min: 5, max: 3600 } as const;

export const WORD_COUNT_PRESETS = [10, 25, 50, 100] as const;

export const LANGUAGES = {
  en: { code: "en", name: "English", direction: "ltr" },
} as const;
export type LanguageCode = keyof typeof LANGUAGES;
export const LANGUAGE_CODES = Object.keys(LANGUAGES) as [LanguageCode, ...LanguageCode[]];

/** Standard definition: one "word" is five characters, including spaces. */
export const CHARS_PER_WORD = 5;

/** Largest PRNG seed; seeds are stored in a signed 32-bit Postgres INT. */
export const MAX_SEED = 0x7fffffff;
