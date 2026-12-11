/** Preset durations (seconds) offered in the test toolbar. */
export const TIME_PRESETS_SECONDS = [15, 30, 60, 120] as const;

/** Extended durations available as stamina tests. */
export const STAMINA_PRESETS_SECONDS = [180, 300, 600] as const;

export const CUSTOM_DURATION_LIMITS_SECONDS = { min: 5, max: 3600 } as const;

export const WORD_COUNT_PRESETS = [10, 25, 50, 100] as const;

/**
 * Typing languages: English and Urdu first, then alphabetically by English name. The script
 * decides letter case (only Latin, Cyrillic, Greek and Armenian have it), punctuation and,
 * with the direction, how the text is laid out.
 */
export const LANGUAGES = {
  en: { code: "en", name: "English", nativeName: "English", direction: "ltr", script: "latin" },
  ur: { code: "ur", name: "Urdu", nativeName: "اردو", direction: "rtl", script: "arabic" },
  af: { code: "af", name: "Afrikaans", nativeName: "Afrikaans", direction: "ltr", script: "latin" },
  sq: { code: "sq", name: "Albanian", nativeName: "Shqip", direction: "ltr", script: "latin" },
  ar: { code: "ar", name: "Arabic", nativeName: "العربية", direction: "rtl", script: "arabic" },
  hy: { code: "hy", name: "Armenian", nativeName: "Հայերեն", direction: "ltr", script: "armenian" },
  az: {
    code: "az",
    name: "Azerbaijani",
    nativeName: "Azərbaycanca",
    direction: "ltr",
    script: "latin",
  },
  bn: { code: "bn", name: "Bengali", nativeName: "বাংলা", direction: "ltr", script: "bengali" },
  bg: {
    code: "bg",
    name: "Bulgarian",
    nativeName: "Български",
    direction: "ltr",
    script: "cyrillic",
  },
  ca: { code: "ca", name: "Catalan", nativeName: "Català", direction: "ltr", script: "latin" },
  zh: { code: "zh", name: "Chinese", nativeName: "中文", direction: "ltr", script: "han" },
  hr: { code: "hr", name: "Croatian", nativeName: "Hrvatski", direction: "ltr", script: "latin" },
  cs: { code: "cs", name: "Czech", nativeName: "Čeština", direction: "ltr", script: "latin" },
  da: { code: "da", name: "Danish", nativeName: "Dansk", direction: "ltr", script: "latin" },
  nl: { code: "nl", name: "Dutch", nativeName: "Nederlands", direction: "ltr", script: "latin" },
  et: { code: "et", name: "Estonian", nativeName: "Eesti", direction: "ltr", script: "latin" },
  tl: { code: "tl", name: "Filipino", nativeName: "Filipino", direction: "ltr", script: "latin" },
  fi: { code: "fi", name: "Finnish", nativeName: "Suomi", direction: "ltr", script: "latin" },
  fr: { code: "fr", name: "French", nativeName: "Français", direction: "ltr", script: "latin" },
  ka: { code: "ka", name: "Georgian", nativeName: "ქართული", direction: "ltr", script: "georgian" },
  de: { code: "de", name: "German", nativeName: "Deutsch", direction: "ltr", script: "latin" },
  el: { code: "el", name: "Greek", nativeName: "Ελληνικά", direction: "ltr", script: "greek" },
  gu: { code: "gu", name: "Gujarati", nativeName: "ગુજરાતી", direction: "ltr", script: "gujarati" },
  he: { code: "he", name: "Hebrew", nativeName: "עברית", direction: "rtl", script: "hebrew" },
  hi: { code: "hi", name: "Hindi", nativeName: "हिन्दी", direction: "ltr", script: "devanagari" },
  hu: { code: "hu", name: "Hungarian", nativeName: "Magyar", direction: "ltr", script: "latin" },
  is: { code: "is", name: "Icelandic", nativeName: "Íslenska", direction: "ltr", script: "latin" },
  id: {
    code: "id",
    name: "Indonesian",
    nativeName: "Bahasa Indonesia",
    direction: "ltr",
    script: "latin",
  },
  it: { code: "it", name: "Italian", nativeName: "Italiano", direction: "ltr", script: "latin" },
  ja: { code: "ja", name: "Japanese", nativeName: "日本語", direction: "ltr", script: "japanese" },
  kn: { code: "kn", name: "Kannada", nativeName: "ಕನ್ನಡ", direction: "ltr", script: "kannada" },
  kk: { code: "kk", name: "Kazakh", nativeName: "Қазақша", direction: "ltr", script: "cyrillic" },
  ko: { code: "ko", name: "Korean", nativeName: "한국어", direction: "ltr", script: "hangul" },
  lv: { code: "lv", name: "Latvian", nativeName: "Latviešu", direction: "ltr", script: "latin" },
  lt: { code: "lt", name: "Lithuanian", nativeName: "Lietuvių", direction: "ltr", script: "latin" },
  mk: {
    code: "mk",
    name: "Macedonian",
    nativeName: "Македонски",
    direction: "ltr",
    script: "cyrillic",
  },
  ms: { code: "ms", name: "Malay", nativeName: "Bahasa Melayu", direction: "ltr", script: "latin" },
  ml: {
    code: "ml",
    name: "Malayalam",
    nativeName: "മലയാളം",
    direction: "ltr",
    script: "malayalam",
  },
  mr: { code: "mr", name: "Marathi", nativeName: "मराठी", direction: "ltr", script: "devanagari" },
  ne: { code: "ne", name: "Nepali", nativeName: "नेपाली", direction: "ltr", script: "devanagari" },
  no: { code: "no", name: "Norwegian", nativeName: "Norsk", direction: "ltr", script: "latin" },
  ps: { code: "ps", name: "Pashto", nativeName: "پښتو", direction: "rtl", script: "arabic" },
  fa: { code: "fa", name: "Persian", nativeName: "فارسی", direction: "rtl", script: "arabic" },
  pl: { code: "pl", name: "Polish", nativeName: "Polski", direction: "ltr", script: "latin" },
  pt: {
    code: "pt",
    name: "Portuguese",
    nativeName: "Português",
    direction: "ltr",
    script: "latin",
  },
  pa: { code: "pa", name: "Punjabi", nativeName: "ਪੰਜਾਬੀ", direction: "ltr", script: "gurmukhi" },
  ro: { code: "ro", name: "Romanian", nativeName: "Română", direction: "ltr", script: "latin" },
  ru: { code: "ru", name: "Russian", nativeName: "Русский", direction: "ltr", script: "cyrillic" },
  sr: { code: "sr", name: "Serbian", nativeName: "Српски", direction: "ltr", script: "cyrillic" },
  sk: { code: "sk", name: "Slovak", nativeName: "Slovenčina", direction: "ltr", script: "latin" },
  sl: {
    code: "sl",
    name: "Slovenian",
    nativeName: "Slovenščina",
    direction: "ltr",
    script: "latin",
  },
  es: { code: "es", name: "Spanish", nativeName: "Español", direction: "ltr", script: "latin" },
  sw: { code: "sw", name: "Swahili", nativeName: "Kiswahili", direction: "ltr", script: "latin" },
  sv: { code: "sv", name: "Swedish", nativeName: "Svenska", direction: "ltr", script: "latin" },
  ta: { code: "ta", name: "Tamil", nativeName: "தமிழ்", direction: "ltr", script: "tamil" },
  te: { code: "te", name: "Telugu", nativeName: "తెలుగు", direction: "ltr", script: "telugu" },
  th: { code: "th", name: "Thai", nativeName: "ไทย", direction: "ltr", script: "thai" },
  tr: { code: "tr", name: "Turkish", nativeName: "Türkçe", direction: "ltr", script: "latin" },
  uk: {
    code: "uk",
    name: "Ukrainian",
    nativeName: "Українська",
    direction: "ltr",
    script: "cyrillic",
  },
  vi: {
    code: "vi",
    name: "Vietnamese",
    nativeName: "Tiếng Việt",
    direction: "ltr",
    script: "latin",
  },
} as const;
export type LanguageCode = keyof typeof LANGUAGES;
export const LANGUAGE_CODES = Object.keys(LANGUAGES) as [LanguageCode, ...LanguageCode[]];
export type LanguageScript = (typeof LANGUAGES)[LanguageCode]["script"];

/** Scripts with upper and lower case: tests may capitalise words in them. */
export const CASED_SCRIPTS: ReadonlySet<LanguageScript> = new Set([
  "latin",
  "cyrillic",
  "greek",
  "armenian",
]);

/** Standard definition: one "word" is five characters, including spaces. */
export const CHARS_PER_WORD = 5;

/** Largest PRNG seed; seeds are stored in a signed 32-bit Postgres INT. */
export const MAX_SEED = 0x7fffffff;
