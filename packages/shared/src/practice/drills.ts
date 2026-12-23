import type { LanguageCode } from "../constants/typing.js";
import { ENGLISH_DIFFICULT, ENGLISH_LONG } from "../content/english-extra.js";
import { KEY_SENTENCES, RARE_LETTER_WORDS } from "../content/key-drills.js";
import { ENGLISH_200, WORD_LISTS } from "../content/words.js";
import type { DrillTargets, PerformanceProfile } from "../contracts/practice.js";
import { createSeededRandom } from "../random.js";
import { ALTERNATING_WORDS } from "../text/build.js";
import { applyModifiers, randomNumber } from "../text/modifiers.js";
import { CUSTOM_TEXT_MAX } from "../text/setup.js";
import { PRACTICE_LEVELS, PRACTICE_MODE_INFO, type PracticeMode } from "./modes.js";

/**
 * Builds a personalised drill: text plus targets. Deterministic for a given request, so the
 * server can regenerate and verify it. The text is played as a custom-text typing test,
 * which reuses the engine, the integrity checks and the server re-scoring unchanged.
 */

export interface DrillRequest {
  mode: PracticeMode;
  level: number;
  seed: number;
  language: LanguageCode;
  profile: PerformanceProfile;
  /** Keys chosen for this drill, in place of the profile's weak keys. */
  focusKeys?: readonly string[] | undefined;
  /** About how long the drill should take at the user's own speed (default: by mode). */
  minutes?: number | undefined;
}

export interface Drill {
  mode: PracticeMode;
  basedOn: PracticeMode;
  title: string;
  description: string;
  text: string;
  focusKeys: string[];
  level: number;
  targets: DrillTargets;
  stopOnError: boolean;
}

type Random = () => number;
type GeneratorMode = Exclude<PracticeMode, "daily">;

/** Without a recent result to go on, targets assume a beginner. */
const DEFAULT_WPM = 30;
const DEFAULT_ACCURACY = 92;

const unique = (words: readonly string[]) => [...new Set(words)];
const EN_POOL = unique([
  ...ENGLISH_200,
  ...ENGLISH_DIFFICULT,
  ...ENGLISH_LONG,
  ...RARE_LETTER_WORDS,
  ...ALTERNATING_WORDS,
]).filter((word) => /^[a-z]+$/.test(word));
const EN_SHORT = ENGLISH_200.filter((word) => word.length <= 5);

export const clampLevel = (level: number) =>
  Math.min(PRACTICE_LEVELS.max, Math.max(PRACTICE_LEVELS.min, Math.round(level)));

function pick<T>(items: readonly T[], random: Random): T {
  const item = items[Math.floor(random() * items.length)];
  if (item === undefined) throw new RangeError("Cannot pick from an empty list");
  return item;
}

/** `count` words, never the same word twice in a row. */
function sample(pool: readonly string[], count: number, random: Random): string[] {
  const words: string[] = [];
  while (words.length < count) {
    const word = pick(pool, random);
    if (word !== words.at(-1) || pool.length === 1) words.push(word);
  }
  return words;
}

/** Longest word a drill uses at each level: short words first, longer ones as you progress. */
const maxWordLength = (level: number) => 4 + level * 2;

/**
 * Words containing the focus sequences, densest first (most focus per letter), up to the
 * level's word length.
 */
function wordsContaining(
  pool: readonly string[],
  focus: readonly string[],
  level: number,
  limit = 60,
): string[] {
  if (focus.length === 0) return [];
  const fitting = pool.filter((word) => focus.some((sequence) => word.includes(sequence)));
  const short = fitting.filter((word) => word.length <= maxWordLength(level));
  // A rare letter may have too few short words: better long ones than the same three.
  return (short.length >= 6 ? short : fitting)
    .map((word) => ({
      word,
      density:
        focus.reduce(
          (sum, sequence) => sum + (word.split(sequence).length - 1) * sequence.length,
          0,
        ) / word.length,
    }))
    .filter((entry) => entry.density > 0)
    .sort((a, b) => b.density - a.density || a.word.length - b.word.length)
    .slice(0, limit)
    .map((entry) => entry.word);
}

/** Interleaves focus words with filler: higher levels use more focus words. */
function mix(
  focusWords: readonly string[],
  filler: readonly string[],
  count: number,
  focusShare: number,
  random: Random,
) {
  if (focusWords.length === 0) return sample(filler, count, random);
  const words: string[] = [];
  while (words.length < count) {
    const pool = random() < focusShare ? focusWords : filler;
    const word = pick(pool, random);
    if (word !== words.at(-1)) words.push(word);
  }
  return words;
}

function targetsFor(mode: GeneratorMode, level: number, profile: PerformanceProfile): DrillTargets {
  const wpm = profile.baseline.wpm;
  const accuracy = profile.baseline.accuracy ?? DEFAULT_ACCURACY;
  const speed = (factor: number) => (wpm === null ? null : Math.max(10, Math.round(wpm * factor)));
  const round1 = (value: number) => Math.round(value * 10) / 10;
  switch (mode) {
    case "single-key":
    case "key-combinations":
      // Not words: slower than usual typing, and there to be typed cleanly.
      return { wpm: speed(0.5 + 0.05 * level), accuracy: Math.min(97, 91 + level) };
    case "speed":
      return {
        wpm: speed(1 + 0.04 * level) ?? Math.round(DEFAULT_WPM * (1 + 0.04 * level)),
        accuracy: 90,
      };
    case "accuracy":
      return { wpm: speed(0.7), accuracy: Math.min(99, 94 + level) };
    case "stamina":
      return { wpm: speed(0.85 + 0.03 * level), accuracy: Math.min(97, 91 + level) };
    default:
      return {
        wpm: speed(0.75 + 0.05 * level),
        // A little above the user's own accuracy, never below 90 or above 98.
        accuracy: round1(Math.min(98, Math.max(90 + level, Math.min(accuracy, 97) + level * 0.3))),
      };
  }
}

interface Generated {
  words: string[];
  focusKeys: string[];
  stopOnError?: boolean;
}

/** The letter pairs with a key that turn up most in the words, most common first. */
function commonPairs(pool: readonly string[], key: string, limit: number): string[] {
  const counts = new Map<string, number>();
  for (const word of pool) {
    const chars = Array.from(word);
    for (let index = 1; index < chars.length; index++) {
      const pair = `${chars[index - 1] ?? ""}${chars[index] ?? ""}`;
      if (pair.includes(key)) counts.set(pair, (counts.get(pair) ?? 0) + 1);
    }
  }
  const ranked = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  // Pairs a word or two happens to have ("dq") aren't worth drilling.
  const usual = ranked.filter(([, count]) => count >= 3);
  return (usual.length > 0 ? usual : ranked).slice(0, limit).map(([pair]) => pair);
}

const HOME_KEYS = { left: ["a", "s", "d", "f"], right: ["j", "k", "l"] };
const LEFT_HAND = new Set("qwertasdfgzxcvb");

/** "fff fjf jff": a key repeated, then moving to and from the keys the fingers rest on. */
function singleKeyGroups(
  keys: readonly string[],
  common: readonly string[],
  level: number,
  count: number,
  random: Random,
): string[] {
  const groups: string[] = [];
  // Several groups on one key before the next, so the finger settles.
  const run = Math.max(4, Math.round(count / Math.max(1, keys.length * 2)));
  for (let index = 0; groups.length < count; index++) {
    const key = keys[index % keys.length];
    if (key === undefined) break;
    const latin = /^[a-z]$/.test(key);
    const rest = latin
      ? [...(LEFT_HAND.has(key) ? HOME_KEYS.left : HOME_KEYS.right), "e", "o"]
      : unique(common.slice(0, 30).flatMap((word) => Array.from(word)));
    // Four of some letters: three in a row would read as something else.
    const alone = key.repeat(key === "k" || key === "x" ? 4 : 3);
    const partners = rest.filter((other) => other !== key);
    for (let step = 0; step < run && groups.length < count; step++) {
      const partner = pick(partners, random);
      const shapes = [
        alone,
        key + partner + key,
        partner + key + partner,
        key + key + partner,
        ...(level >= 2 ? [partner + key + key + partner, key + partner + partner + key] : []),
        ...(level >= 4 ? [key + partner + key + pick(partners, random) + key] : []),
      ];
      const shape = step === 0 ? alone : pick(shapes, random);
      groups.push(shape === groups.at(-1) ? partner + key + partner : shape);
    }
  }
  return groups;
}

/** Sentences richest in the keys, until there are enough words. Never cut in the middle. */
function sentencesWith(
  keys: readonly string[],
  common: readonly string[],
  language: LanguageCode,
  count: number,
  random: Random,
): string[] {
  if (language !== "en") {
    const plain = { punctuation: true, capitalization: true, numbers: false, language };
    const focus = common.filter((word) => keys.some((key) => word.includes(key)));
    return applyModifiers(mix(focus, common, count, 0.6, random), plain, random);
  }
  const rated = KEY_SENTENCES.map((sentence) => {
    const text = sentence.toLowerCase();
    // Every key counts for itself, so a common letter doesn't crowd out a rare one.
    const score = keys.reduce(
      (sum, key) => sum + Math.min(3, text.split(key).length - 1) / keys.length,
      0,
    );
    return { sentence, score: score + random() * 0.75 };
  }).sort((a, b) => b.score - a.score);
  const words: string[] = [];
  for (const { sentence } of rated) {
    if (words.length >= count) break;
    words.push(...sentence.split(" "));
  }
  return words;
}

function generate(
  mode: GeneratorMode,
  level: number,
  profile: PerformanceProfile,
  language: LanguageCode,
  random: Random,
  /** Keys chosen for this drill (the profile's weak keys are not a choice). */
  focusOnly: readonly string[],
  wanted?: number,
): Generated {
  const english = language === "en";
  const pool = english ? EN_POOL : WORD_LISTS[language];
  const common = english ? ENGLISH_200 : WORD_LISTS[language];
  const count = wanted ?? 18 + level * 6;
  const plain = { punctuation: false, capitalization: false, numbers: false, language };

  const keys = profile.weakKeys.length > 0 ? profile.weakKeys : ["q", "z", "x", "p"];

  switch (mode) {
    case "single-key":
      return { words: singleKeyGroups(keys, common, level, count, random), focusKeys: keys };
    case "key-combinations": {
      const words: string[] = [];
      const parts = keys.map((key) => ({
        pairs: commonPairs(pool, key, 2 + level),
        words: wordsContaining(pool, [key], level, 30),
      }));
      for (let index = 0; words.length < count; index++) {
        const part = parts[index % parts.length];
        if (!part) break;
        // A pair on its own, twice, then a word that uses it.
        const pair = part.pairs.length > 0 ? pick(part.pairs, random) : "";
        if (pair) words.push(pair + pair, pair);
        const using = part.words.filter((word) => word.includes(pair));
        words.push(pick(using.length > 0 ? using : common, random));
      }
      return { words, focusKeys: keys };
    }
    case "sentences":
      return { words: sentencesWith(keys, common, language, count, random), focusKeys: keys };
    case "mixed-keys": {
      const several = pool.filter(
        (word) =>
          word.length <= maxWordLength(level) + 2 &&
          keys.filter((key) => word.includes(key)).length > 1,
      );
      const each = keys.map((key) => wordsContaining(pool, [key], level, 30));
      const words: string[] = [];
      // Each key in turn, with words that join two of them in between.
      for (let index = 0; words.length < count; index++) {
        const own = each[index % each.length] ?? [];
        const from = several.length >= 4 && index % 2 === 1 ? several : own;
        const word = pick(from.length > 0 ? from : common, random);
        words.push(word === words.at(-1) ? pick(common, random) : word);
      }
      return { words, focusKeys: keys };
    }
    case "weak-keys": {
      return {
        words: mix(wordsContaining(pool, keys, level), common, count, 0.55 + level * 0.07, random),
        focusKeys: keys,
      };
    }
    case "difficult-words": {
      // Only dictionary words: a user's custom text never comes back in a drill.
      const known = new Set(pool);
      const own = profile.difficultWords
        .filter((word) => known.has(word.toLowerCase()))
        .map((word) => word.toLowerCase());
      const focus =
        own.length > 0 ? own : english ? ENGLISH_DIFFICULT.slice(0, 40) : common.slice(-40);
      return {
        words: mix(focus, english ? ENGLISH_DIFFICULT : common, count, 0.6 + level * 0.05, random),
        focusKeys: [],
      };
    }
    case "finger-coordination": {
      const pairs =
        profile.weakCombinations.length > 0 ? profile.weakCombinations : ["th", "er", "ou", "ed"];
      const focus = wordsContaining(pool, pairs, level);
      const filler = english && level >= 2 ? ALTERNATING_WORDS : common;
      return { words: mix(focus, filler, count, 0.5 + level * 0.06, random), focusKeys: pairs };
    }
    case "punctuation": {
      const words = applyModifiers(
        sample(common, count, random),
        { ...plain, punctuation: true },
        random,
      );
      // Higher levels add extra marks inside sentences.
      const extra = [",", ";", ":", "-"];
      return {
        words: words.map((word) =>
          random() < level * 0.04 && /\p{L}$/u.test(word) ? word + pick(extra, random) : word,
        ),
        focusKeys: [".", ",", "?", "!", ";", ":"],
      };
    }
    case "numbers": {
      const words = applyModifiers(
        sample(common, count, random),
        { ...plain, numbers: true },
        random,
      );
      const share = 0.05 + level * 0.05;
      const formats = [
        () => randomNumber(random),
        () =>
          `${String(1 + Math.floor(random() * 99))}.${String(Math.floor(random() * 100)).padStart(2, "0")}`,
        () => `${String(1 + Math.floor(random() * 28))}/${String(1 + Math.floor(random() * 12))}`,
        () => `${String(Math.floor(random() * 100))}%`,
      ];
      return {
        words: words.map((word) =>
          random() < share
            ? pick(formats.slice(0, Math.min(formats.length, 1 + level)), random)()
            : word,
        ),
        focusKeys: ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"],
      };
    }
    case "capitalization": {
      if (!english) return generate("accuracy", level, profile, language, random, [], wanted);
      const words = sample(common, count, random).map((word) => {
        const roll = random();
        if (roll < 0.03 + level * 0.02 && word.length <= 5) return word.toUpperCase();
        if (roll < 0.2 + level * 0.08) return word.charAt(0).toUpperCase() + word.slice(1);
        return word;
      });
      return { words, focusKeys: [] };
    }
    case "speed":
      // Short familiar words; with keys chosen for the drill, half of them use those keys.
      return {
        words: mix(
          wordsContaining(pool, focusOnly, level),
          english ? EN_SHORT : common,
          wanted ?? 25 + level * 5,
          0.5,
          random,
        ),
        focusKeys: [...focusOnly],
      };
    case "accuracy": {
      const focus = wordsContaining(pool, profile.weakKeys, level);
      return {
        words: mix(focus, common, count, 0.35, random),
        focusKeys: profile.weakKeys,
        stopOnError: level >= 4,
      };
    }
    case "stamina": {
      const words = sample(common, 80 + level * 40, random);
      return {
        words: level >= 3 ? applyModifiers(words, { ...plain, punctuation: true }, random) : words,
        focusKeys: [],
      };
    }
  }
}

/** The daily drill rotates through the user's recommended modes, one per day. */
function dailyMode(profile: PerformanceProfile, seed: number): GeneratorMode {
  const options = profile.recommendedModes.filter(
    (mode): mode is GeneratorMode => mode !== "daily",
  );
  const choices: readonly GeneratorMode[] =
    options.length > 0 ? options : ["accuracy", "weak-keys", "speed"];
  return choices[seed % choices.length] ?? "accuracy";
}

export function buildDrill(request: DrillRequest): Drill {
  const level = clampLevel(request.level);
  const basedOn =
    request.mode === "daily" ? dailyMode(request.profile, request.seed) : request.mode;
  const random = createSeededRandom(request.seed);
  const chosen = [...new Set(request.focusKeys ?? [])];
  const profile = chosen.length > 0 ? { ...request.profile, weakKeys: chosen } : request.profile;
  // For a drill of so many minutes: enough characters for them at the user's own speed.
  const chars =
    request.minutes === undefined
      ? undefined
      : Math.round((profile.baseline.wpm ?? DEFAULT_WPM) * request.minutes * 5);
  const generated = generate(
    basedOn,
    level,
    profile,
    request.language,
    random,
    chosen,
    // Sentences stay whole, so they aim at the length; the rest is cut to it below.
    chars === undefined ? undefined : Math.ceil(chars / (basedOn === "sentences" ? 5.5 : 3)),
  );

  let text = generated.words.join(" ");
  if (chars !== undefined && basedOn !== "sentences" && text.length > chars) {
    text = text.slice(0, Math.max(text.lastIndexOf(" ", chars), text.indexOf(" ")));
  }
  if (text.length > CUSTOM_TEXT_MAX) text = text.slice(0, text.lastIndexOf(" ", CUSTOM_TEXT_MAX));

  const info = PRACTICE_MODE_INFO[request.mode];
  return {
    mode: request.mode,
    basedOn,
    title:
      request.mode === "daily" ? `${info.title}: ${PRACTICE_MODE_INFO[basedOn].title}` : info.title,
    description:
      chosen.length > 0 && KEYED_DESCRIPTION[basedOn]
        ? KEYED_DESCRIPTION[basedOn](listKeys(chosen))
        : request.mode === "daily"
          ? PRACTICE_MODE_INFO[basedOn].description
          : info.description,
    text,
    focusKeys: generated.focusKeys,
    level,
    targets: targetsFor(basedOn, level, profile),
    stopOnError: generated.stopOnError ?? false,
  };
}

/** What a drill says when it is built around chosen keys ("F, J and K"). */
const KEYED_DESCRIPTION: Partial<Record<GeneratorMode, (keys: string) => string>> = {
  "single-key": (keys) => `${keys}, repeated and mixed with the keys your fingers rest on.`,
  "key-combinations": (keys) => `${keys} with the letters most often next to them.`,
  "weak-keys": (keys) => `Words packed with ${keys}, mixed with common words.`,
  sentences: (keys) => `Whole sentences rich in ${keys}.`,
  "mixed-keys": (keys) => `Words that move between ${keys}.`,
  accuracy: (keys) => `Slow and steady: every key right, with extra ${keys}.`,
  speed: (keys) => `Short words with ${keys}, a little faster than your usual pace.`,
};

/** "F, J and K". */
export function listKeys(keys: readonly string[]): string {
  const shown = keys.map((key) => key.toUpperCase());
  return shown.length > 1
    ? `${shown.slice(0, -1).join(", ")} and ${shown.at(-1) ?? ""}`
    : (shown[0] ?? "");
}

/** A drill passes when it meets both targets. */
export function drillPassed(
  targets: DrillTargets,
  result: { wpm: number; accuracy: number },
): boolean {
  return result.accuracy >= targets.accuracy && (targets.wpm === null || result.wpm >= targets.wpm);
}

/**
 * The next level for a mode, from the verdicts of its recent drills (newest first). Two
 * passes in a row at the current level step up; two failures step down; otherwise stay.
 */
export function nextLevel(recent: readonly { level: number; passed: boolean }[]): number {
  const current = recent[0]?.level;
  if (current === undefined) return PRACTICE_LEVELS.min;
  const atLevel = recent.filter((drill) => drill.level === current).slice(0, 2);
  if (atLevel.length === 2 && atLevel.every((drill) => drill.passed))
    return clampLevel(current + 1);
  if (atLevel.length === 2 && atLevel.every((drill) => !drill.passed))
    return clampLevel(current - 1);
  return current;
}
