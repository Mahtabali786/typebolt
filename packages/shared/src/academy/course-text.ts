import { ENGLISH_DIFFICULT } from "../content/english-extra.js";
import { WORD_LISTS } from "../content/words.js";
import { createSeededRandom } from "../random.js";
import { CUSTOM_TEXT_MAX } from "../text/setup.js";
import { courseLesson, lessonFocus, type CourseLesson, type PracticeStage } from "./course.js";
import { COURSE_PASSAGES, COURSE_SENTENCES, COURSE_WORD_BANK } from "./course-words.js";
import { fingerFor, HOME_KEY } from "./fingers.js";

/**
 * Text for the touch-typing course. Guided steps are fixed and short; practice stages are
 * generated from a seed, so the server (which issues and re-scores a signed-in learner's
 * run) and the browser (a visitor's run) make exactly the same text for the same seed.
 * Every character comes from the keys the lesson has taught.
 */

type Random = () => number;

const pick = <T>(items: readonly T[], random: Random): T => {
  const item = items[Math.floor(random() * items.length)];
  if (item === undefined) throw new RangeError("Cannot pick from an empty list");
  return item;
};

const unique = (text: string): string[] => [...new Set(Array.from(text.replace(/\s/g, "")))];

const PUNCTUATION = new Set(",.;:'?!-/");

/** The home key that mirrors a home key on the other hand (F and J, D and K, …). */
const MIRROR: Readonly<Record<string, string>> = {
  a: ";",
  s: "l",
  d: "k",
  f: "j",
  g: "h",
  h: "g",
  j: "f",
  k: "d",
  l: "s",
  ";": "a",
};

/**
 * The key a reach starts and ends on: the finger's home key, or for a home key its mirror
 * on the other hand ("fjf"). Null when that key isn't taught yet.
 */
export function anchorKey(key: string, allowed: ReadonlySet<string>): string | null {
  const located = fingerFor(key.toLowerCase());
  if (!located) return null;
  const home = HOME_KEY[located.finger];
  const anchor = located.key === home || home === " " ? MIRROR[located.key] : home;
  return anchor !== undefined && allowed.has(anchor) ? anchor : null;
}

/** The guided steps of a lesson: its own, or built from its new keys (f, ff, fjf…). */
export function guidedSteps(lesson: CourseLesson): string[] {
  if (lesson.guided) return [...lesson.guided];
  const keys = unique(lesson.newKeys);
  const allowed = new Set(unique(lesson.keys));
  if (keys.length > 2) {
    // Many new keys (the whole home row): one short step per key, then all of them.
    return [...keys.map((key) => `${key}${key}`), keys.join(""), keys.join(" ")];
  }
  const steps: string[] = [];
  for (const key of keys) {
    const anchor = anchorKey(key, allowed);
    steps.push(key, `${key}${key}`, `${key} ${key} ${key}`);
    if (anchor) steps.push(`${key}${anchor}`, `${anchor}${key}${anchor}`);
  }
  if (keys.length === 2)
    steps.push(keys.join(""), `${keys.join(" ")} ${[...keys].reverse().join(" ")}`);
  return steps;
}

// --- Word pools ------------------------------------------------------------------------------

const DICTIONARY = [...new Set([...COURSE_WORD_BANK, ...WORD_LISTS.en, ...ENGLISH_DIFFICULT])];
const poolCache = new Map<string, string[]>();

/** Every known word made only of the given (lowercase) keys. */
export function wordsFromKeys(keys: string): string[] {
  const id = unique(keys).sort().join("");
  const cached = poolCache.get(id);
  if (cached) return cached;
  const allowed = new Set(id);
  const words = DICTIONARY.filter(
    (word) =>
      (word.length >= 2 || word === "a") &&
      /^[a-z';-]+$/.test(word) &&
      Array.from(word).every((char) => allowed.has(char)),
  );
  poolCache.set(id, words);
  return words;
}

interface Context {
  random: Random;
  /** Taught keys, lowercase (letters, digits, marks). */
  allowed: ReadonlySet<string>;
  focus: string[];
  stage: PracticeStage;
  words: string[];
  /** Words that contain a focus key. */
  focusWords: string[];
}

function token(ctx: Context): string {
  return pick(ctx.focus, ctx.random);
}

function keysToken(ctx: Context): string {
  const key = token(ctx);
  return key.repeat(1 + Math.floor(ctx.random() * 3));
}

function comboToken(ctx: Context): string {
  const length = 2 + Math.floor(ctx.random() * 2);
  const pool = [...ctx.allowed].filter((key) => !PUNCTUATION.has(key));
  const chars = [token(ctx)];
  while (chars.length < length) {
    chars.push(
      ctx.random() < 0.6 ? token(ctx) : pick(pool.length > 0 ? pool : ctx.focus, ctx.random),
    );
  }
  // The focus key lands anywhere, not always first.
  const at = Math.floor(ctx.random() * chars.length);
  [chars[0], chars[at]] = [chars[at] ?? "", chars[0] ?? ""];
  return chars.join("");
}

const PATTERNS = ["kak", "aka", "kka", "aak", "ka", "ak", "kaka"] as const;

function patternToken(ctx: Context): string {
  const key = token(ctx);
  const anchor = anchorKey(key, ctx.allowed) ?? key;
  return pick(PATTERNS, ctx.random)
    .replaceAll("k", "\u0000")
    .replaceAll("a", anchor)
    .replaceAll("\u0000", key);
}

function wordToken(ctx: Context): string {
  if (ctx.words.length < 4) return comboToken(ctx);
  const pool = ctx.focusWords.length >= 3 && ctx.random() < 0.7 ? ctx.focusWords : ctx.words;
  return pick(pool, ctx.random);
}

const capitalise = (word: string) => `${word.charAt(0).toUpperCase()}${word.slice(1)}`;

/** A number made only of the taught digits. */
function numberToken(ctx: Context): string | null {
  const digits = [...ctx.allowed].filter((key) => /\d/.test(key));
  if (digits.length === 0) return null;
  const length = 1 + Math.floor(ctx.random() * 4);
  return Array.from({ length }, () => pick(digits, ctx.random)).join("");
}

/** Capitals, numbers and commas sprinkled over a run of words, as the stage allows. */
function decorate(words: string[], ctx: Context): string[] {
  const { stage, random, allowed } = ctx;
  return words.map((word) => {
    let next = word;
    if (stage.numbers && random() < 0.22) next = numberToken(ctx) ?? next;
    if (stage.capitals && random() < 0.3) next = capitalise(next);
    if (stage.punctuation && allowed.has(",") && random() < 0.12) next = `${next},`;
    return next;
  });
}

function sentence(ctx: Context): string {
  const { random, allowed, stage } = ctx;
  // Later levels mix in written sentences when every key in them is taught.
  const written = COURSE_SENTENCES.filter((item) =>
    Array.from(item).every((char) => char === " " || allowed.has(char)),
  );
  let words: string[];
  if (written.length > 0 && random() < 0.4) {
    words = pick(written, random).split(" ");
  } else {
    const length = 4 + Math.floor(random() * 5);
    words = decorate(
      Array.from({ length }, () => wordToken(ctx)),
      ctx,
    );
    words = words.map((word, index) =>
      index === words.length - 1 ? word.replace(/,$/, "") : word,
    );
  }
  if (stage.capitals && words[0]) words[0] = capitalise(words[0]);
  const marks =
    stage.punctuation || stage.capitals
      ? [".", ".", ".", "?", "!"].filter((mark) => allowed.has(mark))
      : allowed.has(".")
        ? ["."]
        : [];
  const end = marks.length > 0 ? pick(marks, random) : "";
  return `${words.join(" ")}${end}`;
}

/** Sentences joined into running text; without a full stop, a semicolon separates them. */
function sentences(count: number, ctx: Context): string {
  const items = Array.from({ length: count }, () => sentence(ctx));
  const joiner = /[.?!]$/.test(items[0] ?? "") ? " " : ctx.allowed.has(";") ? "; " : " ";
  return items.join(joiner);
}

function truncate(text: string): string {
  const trimmed = text.trim();
  if (trimmed.length <= CUSTOM_TEXT_MAX) return trimmed;
  return trimmed.slice(0, trimmed.lastIndexOf(" ", CUSTOM_TEXT_MAX));
}

/** The text of one practice stage of a lesson, for a seed. */
export function stageText(lesson: CourseLesson, stageIndex: number, seed: number): string {
  const stage = lesson.practice[stageIndex];
  if (!stage) throw new RangeError(`Lesson "${lesson.slug}" has no stage ${String(stageIndex)}`);
  const random = createSeededRandom(seed);

  if (stage.kind === "text") {
    const texts = [...(stage.texts ?? COURSE_PASSAGES)];
    // A seeded shuffle, then as many texts as the stage asks for.
    for (let index = texts.length - 1; index > 0; index--) {
      const other = Math.floor(random() * (index + 1));
      [texts[index], texts[other]] = [texts[other] ?? "", texts[index] ?? ""];
    }
    return truncate(texts.slice(0, Math.max(1, stage.count)).join(" "));
  }

  const keys = lesson.keys.toLowerCase();
  const allowed = new Set(unique(keys));
  const focus = unique(lessonFocus(lesson).toLowerCase()).filter((key) => allowed.has(key));
  const words = wordsFromKeys(keys);
  const ctx: Context = {
    random,
    allowed,
    focus: focus.length > 0 ? focus : [...allowed],
    stage,
    words,
    focusWords: words.filter((word) => focus.some((key) => word.includes(key))),
  };

  const tokens = (make: (ctx: Context) => string) =>
    Array.from({ length: stage.count }, () => make(ctx));

  switch (stage.kind) {
    case "keys":
      return tokens(keysToken).join(" ");
    case "combos":
      return decorate(tokens(comboToken), { ...ctx, stage: { ...stage, capitals: false } }).join(
        " ",
      );
    case "patterns":
      return tokens(patternToken).join(" ");
    case "words":
      return decorate(tokens(wordToken), ctx).join(" ");
    case "sentences":
    case "paragraph":
      return truncate(sentences(stage.count, ctx));
  }
}

/** A stage's text by lesson slug (lesson exercises store the slug and stage). */
export function courseStageText(lessonSlug: string, stageIndex: number, seed: number): string {
  const lesson = courseLesson(lessonSlug);
  if (!lesson) throw new Error(`Unknown course lesson "${lessonSlug}"`);
  return stageText(lesson, stageIndex, seed);
}
