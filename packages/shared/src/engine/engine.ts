import { accuracy, charactersPerMinute, consistency, netWpm, rawWpm } from "./formulas.js";
import {
  deleteLastUnit,
  graphemes,
  isPartialGrapheme,
  normalize,
  tokenizeText,
  type WordToken,
} from "./graphemes.js";
import type {
  ApplyResult,
  CharacterCounts,
  CharView,
  EngineConfig,
  EngineEvent,
  EngineMode,
  EngineSnapshot,
  EngineStatus,
  KeyStat,
  RejectReason,
  SpeedSample,
  TypingResult,
  WordMistake,
  WordView,
} from "./types.js";

/** A word's view and the inputs it was built from (see TypingEngine.views). */
interface CachedView {
  typed: readonly string[];
  committed: boolean;
  inProgress: boolean;
  finishedHere: boolean;
  view: WordView;
}

interface WordState {
  target: string[];
  separator: " " | "\n";
  /** The separator actually typed to commit this word. */
  typedSeparator: string | null;
  indent: string;
  /** Raw typed text (NFC); re-segmented after every edit so combining marks join correctly. */
  typed: string;
  typedChars: string[];
  committed: boolean;
}

interface Keystroke {
  /** Active milliseconds since the start (pauses excluded). */
  t: number;
  correct: boolean;
}

interface ProgressPoint {
  t: number;
  correctChars: number;
}

interface ResolvedConfig {
  mode: EngineMode;
  durationMs: number;
  stopOnError: boolean;
  correctWords: boolean;
  allowBackspace: boolean;
  allowReturnToPreviousWord: boolean;
  allowPause: boolean;
  reverseWords: boolean;
}

const SEPARATORS = new Set([" ", "\n"]);

function toWordState(token: WordToken, reverse: boolean): WordState {
  const target = graphemes(token.word);
  return {
    target: reverse ? target.reverse() : target,
    separator: token.separator,
    typedSeparator: null,
    indent: token.indent,
    typed: "",
    typedChars: [],
    committed: false,
  };
}

function isWordCorrect(word: WordState): boolean {
  return (
    word.typedChars.length === word.target.length &&
    word.typedChars.every((char, index) => char === word.target[index])
  );
}

/** The last typed character is an unfinished prefix of its target (e.g. a letter awaiting its diacritic). */
function hasPendingLast(word: WordState): boolean {
  const index = word.typedChars.length - 1;
  const typed = word.typedChars[index];
  const target = word.target[index];
  return (
    typed !== undefined &&
    target !== undefined &&
    typed !== target &&
    isPartialGrapheme(typed, target)
  );
}

/** One key press standing in the text, with the time it took. */
interface Press {
  /** The character that was due. */
  key: string;
  wrong: boolean;
  ms: number;
  /** First letter of its word: naturally slower than the letters after it. */
  first: boolean;
  /** Typed right after a correction, and the mistake that was being corrected. */
  correction: { key: string | null } | null;
}

/** A right press over this many usual presses is slow; the time over a usual one is lost. */
const SLOW_PRESS = 1.5;
/** One long stop says little about a key: a slow press counts as at most this many usual ones. */
const SLOW_CAP = 3;
/** Fewer presses than this don't show what is usual. */
const MIN_USUAL = 8;

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

/** A press that took more than this many times the test's median press is a hesitation. */
const HESITATION = 2;
/** Presses count as at most this many medians when measuring how even a key is. */
const PRESS_CAP = 3;

function addStat(
  stats: Map<string, KeyStat>,
  key: string,
  correct: boolean,
  latencyMs: number,
): void {
  const stat = stats.get(key) ?? { presses: 0, errors: 0, totalLatencyMs: 0 };
  stat.presses++;
  if (!correct) stat.errors++;
  stat.totalLatencyMs += latencyMs;
  stats.set(key, stat);
}

const copyStats = (stats: Map<string, KeyStat>): Record<string, KeyStat> =>
  Object.fromEntries([...stats].map(([key, stat]) => [key, { ...stat }]));

const reject = (reason: RejectReason, finished = false): ApplyResult => ({
  accepted: false,
  reason,
  finished,
});

/**
 * The typing engine: a deterministic state machine fed with edit actions stamped by a
 * monotonic clock. It knows nothing about the DOM or React. Every rule it applies is
 * specified in docs/TYPING_ENGINE.md, and replaying its event log reproduces a session.
 */
export class TypingEngine {
  readonly config: ResolvedConfig;

  private readonly words: WordState[];
  private current = 0;
  private state: EngineStatus = "idle";
  private startedAt: number | null = null;
  private finishedAt: number | null = null;
  private finalDurationMs: number | null = null;
  private pausedAt: number | null = null;
  private pausedTotal = 0;
  private lastAt = Number.NEGATIVE_INFINITY;
  private backspaces = 0;
  private readonly keystrokes: Keystroke[] = [];
  /** Keystrokes marked correct so far: kept as they happen, so a snapshot never rescans. */
  private correctKeystrokes = 0;
  /**
   * Each word's last view and what it was built from. A snapshot (every keystroke and ten
   * times a second on the clock) rebuilds only the words whose typing or status changed and
   * hands back the same objects for the rest: no per-snapshot garbage for the whole text.
   */
  private readonly views: (CachedView | undefined)[] = [];
  private readonly progress: ProgressPoint[] = [];
  private readonly keyStats = new Map<string, KeyStat>();
  private readonly bigramStats = new Map<string, KeyStat>();
  /** The time before each counted key press, in order (for hesitations and evenness). */
  private readonly pressTimes: { key: string; ms: number }[] = [];
  /** When the last correction happened: the next key is timed from there. */
  private lastCorrection = 0;
  /** The presses standing in each word, its separator included (deleting takes them out). */
  private readonly presses: Press[][] = [];
  /** Time lost to each key's mistakes, and how often it was the key due at a wrong press. */
  private readonly wrongMs = new Map<string, number>();
  private readonly wrongPresses = new Map<string, number>();
  /** Set while correcting: the mistake the deletes in a row are for (null: none found). */
  private correcting: { key: string | null } | null = null;
  /** Expected character of the previous keystroke within the current word (for bigrams). */
  private previousExpected: string | null = null;
  private readonly log: EngineEvent[] = [];

  constructor(config: EngineConfig) {
    if (config.mode === "time" && !(config.durationMs !== undefined && config.durationMs > 0)) {
      throw new RangeError("Time mode requires a positive durationMs");
    }
    const reverseWords = config.reverseWords ?? false;
    this.words = tokenizeText(config.text).map((token) => toWordState(token, reverseWords));
    if (this.words.length === 0) throw new RangeError("Text must contain at least one word");
    this.config = {
      reverseWords,
      mode: config.mode,
      durationMs: config.durationMs ?? 0,
      stopOnError: config.stopOnError ?? false,
      // Without backspace a wrong word could never be fixed: the rule needs it.
      correctWords: (config.correctWords ?? false) && (config.allowBackspace ?? true),
      allowBackspace: config.allowBackspace ?? true,
      allowReturnToPreviousWord: config.allowReturnToPreviousWord ?? true,
      allowPause: config.allowPause ?? false,
    };
  }

  get status(): EngineStatus {
    return this.state;
  }

  /** Words not yet reached, the current one included (cheap; no snapshot needed). */
  get wordsAhead(): number {
    return this.words.length - this.current;
  }

  /** Accepted actions, in order. Feed to `scoreEvents` to reproduce this session. */
  get events(): readonly EngineEvent[] {
    return this.log;
  }

  // --- Public actions --------------------------------------------------------------------

  insert(text: string, at: number): ApplyResult {
    return this.apply({ type: "insert", text, at });
  }

  deleteBackward(at: number): ApplyResult {
    return this.apply({ type: "deleteBackward", at });
  }

  deleteWordBackward(at: number): ApplyResult {
    return this.apply({ type: "deleteWordBackward", at });
  }

  pause(at: number): ApplyResult {
    return this.apply({ type: "pause", at });
  }

  resume(at: number): ApplyResult {
    return this.apply({ type: "resume", at });
  }

  /** Extends the text (time mode generates words ahead of the typist). */
  appendText(text: string): ApplyResult {
    return this.apply({ type: "append", text });
  }

  /** Advances the clock without input; ends a time-mode test at its boundary. */
  tick(now: number): boolean {
    if (this.state !== "running") return this.state === "finished";
    return this.checkTimeUp(this.clamp(now));
  }

  /** Single entry point for live input and replay. */
  apply(event: EngineEvent): ApplyResult {
    if (event.type === "append") {
      if (this.state === "finished") return reject("finished", true);
      const added = tokenizeText(event.text).map((token) =>
        toWordState(token, this.config.reverseWords),
      );
      if (added.length === 0) return reject("empty");
      // Appended words continue the line, unless the new text starts with a line break.
      const last = this.words.at(-1);
      if (last) last.separator = /^[ \t]*\r?\n/.test(event.text) ? "\n" : " ";
      this.words.push(...added);
      this.log.push(event);
      return { accepted: true, finished: false };
    }

    const at = this.clamp(event.at);
    if (this.state === "finished") return reject("finished", true);
    if (this.checkTimeUp(at)) return reject("time-up", true);

    switch (event.type) {
      case "insert":
        return this.applyInsert(event.text, at);
      case "deleteBackward":
      case "deleteWordBackward":
        return this.applyDelete(event.type === "deleteWordBackward", at);
      case "pause":
        if (!this.config.allowPause) return reject("pause-not-allowed");
        if (this.state !== "running") return reject("not-running");
        this.pausedAt = at;
        this.state = "paused";
        this.log.push({ type: "pause", at });
        return { accepted: true, finished: false };
      case "resume":
        if (this.state !== "paused") return reject("not-paused");
        this.resumeAt(at);
        return { accepted: true, finished: false };
    }
  }

  // --- Reading state ----------------------------------------------------------------------

  /** Active elapsed time (pauses excluded); frozen once finished. */
  elapsedMs(now: number): number {
    if (this.finalDurationMs !== null) return this.finalDurationMs;
    return this.activeElapsed(Math.max(now, this.lastAt));
  }

  remainingMs(now: number): number | null {
    if (this.config.mode !== "time") return null;
    return Math.max(0, this.config.durationMs - this.elapsedMs(now));
  }

  counts(): CharacterCounts {
    let correctChars = 0;
    let incorrectChars = 0;
    let extraChars = 0;
    let missedChars = 0;
    const lastIndex = this.words.length - 1;

    for (let index = 0; index <= this.current; index++) {
      const word = this.words[index];
      if (!word) continue;
      const inProgress = index === this.current && !word.committed;
      const pendingIndex = inProgress && hasPendingLast(word) ? word.typedChars.length - 1 : -1;

      word.typedChars.forEach((char, position) => {
        if (position >= word.target.length) extraChars++;
        else if (char === word.target[position]) correctChars++;
        else if (position !== pendingIndex) incorrectChars++;
      });
      if (word.committed) {
        missedChars += Math.max(0, word.target.length - word.typedChars.length);
        // The separator after the word (space or Enter) is a correct character only when the
        // word before it was typed exactly: otherwise a run of junk words with spaces between
        // them would still earn speed from the spaces alone. A wrong key there is an error.
        if (index < lastIndex) {
          if (word.typedSeparator !== word.separator) incorrectChars++;
          else if (isWordCorrect(word)) correctChars++;
        }
      }
    }
    return { correctChars, incorrectChars, extraChars, missedChars };
  }

  /**
   * The characters speed is scored from, as in common typing tests: every word typed exactly
   * right with the separator after it, plus the word being typed while it has no mistake yet
   * (all of it once the test ends on it). Right letters inside a wrong word earn nothing, so
   * mashing keys, or a typo in every word, can't score speed from letters right by chance.
   */
  private speedChars(): number {
    let chars = 0;
    const lastIndex = this.words.length - 1;
    for (let index = 0; index <= this.current; index++) {
      const word = this.words[index];
      if (!word) continue;
      if (word.committed) {
        if (!isWordCorrect(word)) continue;
        chars += word.target.length;
        if (index < lastIndex && word.typedSeparator === word.separator) chars++;
        continue;
      }
      // The word being typed: its letters so far, unless one of them is wrong. A letter still
      // awaiting its diacritic isn't counted yet.
      const pendingIndex = hasPendingLast(word) ? word.typedChars.length - 1 : -1;
      let prefix = 0;
      for (let position = 0; position < word.typedChars.length; position++) {
        if (position === pendingIndex) break;
        if (word.typedChars[position] !== word.target[position]) {
          prefix = 0;
          break;
        }
        prefix++;
      }
      chars += prefix;
    }
    return chars;
  }

  snapshot(now: number): EngineSnapshot {
    const elapsedMs = this.elapsedMs(now);
    const correctKeystrokes = this.correctKeystrokes;
    let committed = 0;
    for (const word of this.words) if (word.committed) committed++;

    return {
      status: this.state,
      words: this.words.map((word, index) => this.wordView(word, index)),
      cursor: { word: this.current, char: this.words[this.current]?.typedChars.length ?? 0 },
      elapsedMs,
      remainingMs: this.remainingMs(now),
      progress:
        this.state === "finished"
          ? 1
          : this.config.mode === "time"
            ? Math.min(1, elapsedMs / this.config.durationMs)
            : committed / this.words.length,
      live: {
        wpm: netWpm(this.speedChars(), elapsedMs),
        rawWpm: rawWpm(this.keystrokes.length, elapsedMs),
        accuracy: accuracy(correctKeystrokes, this.keystrokes.length),
        errors: this.keystrokes.length - correctKeystrokes,
      },
    };
  }

  /** Per-key statistics so far (for live heatmaps); a copy, safe to keep. */
  keyStatistics(): Record<string, KeyStat> {
    return copyStats(this.keyStats);
  }

  /** Final metrics. Only available once the test has finished. */
  result(): TypingResult {
    if (this.state !== "finished" || this.finalDurationMs === null) {
      throw new Error("The test has not finished");
    }
    const durationMs = this.finalDurationMs;
    const counts = this.counts();
    const speedChars = this.speedChars();
    const keystrokes = this.keystrokes.length;
    const correctKeystrokes = this.keystrokes.filter((stroke) => stroke.correct).length;
    const history = this.buildHistory(durationMs);

    return {
      mode: this.config.mode,
      durationMs,
      ...counts,
      keystrokes,
      correctKeystrokes,
      errors: keystrokes - correctKeystrokes,
      backspaces: this.backspaces,
      wpm: netWpm(speedChars, durationMs),
      rawWpm: rawWpm(keystrokes, durationMs),
      cpm: charactersPerMinute(speedChars, durationMs),
      rawCpm: charactersPerMinute(keystrokes, durationMs),
      accuracy: accuracy(correctKeystrokes, keystrokes),
      consistency: consistency(history.map((sample) => sample.raw)),
      wordsCompleted: this.words.filter(
        (word, index) =>
          (word.committed || (index === this.current && this.state === "finished")) &&
          isWordCorrect(word),
      ).length,
      history,
      keyStats: this.finalKeyStats(),
      bigramStats: copyStats(this.bigramStats),
      mistakes: this.wordMistakes(),
    };
  }

  /** Per-key statistics with what only the whole test can tell: skips, pauses, evenness. */
  private finalKeyStats(): Record<string, KeyStat> {
    const stats = copyStats(this.keyStats);
    for (const word of this.words) {
      if (!word.committed) continue;
      // The first skipped character already counts as a wrong press (the space typed there).
      for (const char of word.target.slice(word.typedChars.length + 1)) {
        const stat = stats[char];
        if (stat) stat.missed = (stat.missed ?? 0) + 1;
      }
    }
    const sorted = this.pressTimes.map((press) => press.ms).sort((a, b) => a - b);
    const typical = sorted[Math.floor(sorted.length / 2)] ?? 0;
    this.addCosts(stats);
    if (typical <= 0) return stats;
    for (const { key, ms } of this.pressTimes) {
      const stat = stats[key];
      if (!stat) continue;
      // One long stop would drown every other press in the evenness figure: capped.
      const capped = Math.min(ms, typical * PRESS_CAP);
      stat.timed = (stat.timed ?? 0) + 1;
      stat.cappedMs = (stat.cappedMs ?? 0) + capped;
      stat.cappedSquaredMs = (stat.cappedSquaredMs ?? 0) + capped * capped;
      if (ms > typical * HESITATION) stat.hesitations = (stat.hesitations ?? 0) + 1;
    }
    return stats;
  }

  /**
   * What each key cost. Every moment of the test is counted at most once: a press that was
   * deleted, the deletes themselves and a wrong press belong to the mistake; of the right
   * presses that stayed, only the time over a usual press counts as slow.
   */
  private addCosts(stats: Record<string, KeyStat>): void {
    const standing = this.presses.flat();
    const usualPresses = standing.filter(
      (press) => !press.wrong && press.correction === null && press.ms > 0,
    );
    const all = usualPresses.map((press) => press.ms);
    const usual = (first: boolean) => {
      const own = usualPresses.filter((press) => press.first === first).map((press) => press.ms);
      return median(own.length >= MIN_USUAL ? own : all);
    };
    const typical = all.length >= MIN_USUAL ? { first: usual(true), later: usual(false) } : null;

    const wrongMs = new Map(this.wrongMs);
    const slow = new Map<string, { presses: number; ms: number }>();
    const lose = (key: string | null | undefined, ms: number) => {
      if (key) wrongMs.set(key, (wrongMs.get(key) ?? 0) + ms);
    };
    for (const press of standing) {
      // In a word left wrong the press still typed a character: its loss is `lostChars`.
      if (press.wrong || !typical) continue;
      const expected = press.first ? typical.first : typical.later;
      if (press.ms <= expected * SLOW_PRESS) continue;
      const over = Math.min(press.ms, expected * SLOW_CAP) - expected;
      if (press.correction) {
        lose(press.correction.key, over); // finding the place again, not a slow key
        continue;
      }
      const total = slow.get(press.key) ?? { presses: 0, ms: 0 };
      slow.set(press.key, { presses: total.presses + 1, ms: total.ms + over });
    }

    const lostChars = new Map<string, number>();
    this.words.forEach((word, index) => {
      if (index > this.current || isWordCorrect(word)) return;
      // The first mistake in the word is the one it was lost to.
      const key = this.mistakeIn(index);
      if (key === null) return;
      const typed = Math.min(word.typedChars.length, word.target.length);
      const separator =
        word.committed && index < this.words.length - 1 && word.typedSeparator === word.separator;
      lostChars.set(key, (lostChars.get(key) ?? 0) + typed + (separator ? 1 : 0));
    });

    for (const [key, stat] of Object.entries(stats)) {
      const slowKey = slow.get(key);
      stat.slow = slowKey?.presses ?? 0;
      if (slowKey) stat.slowMs = Math.round(slowKey.ms);
      const wrong = this.wrongPresses.get(key);
      if (wrong) stat.wrong = wrong;
      const lost = Math.round(wrongMs.get(key) ?? 0);
      if (lost > 0) stat.wrongMs = lost;
      const chars = lostChars.get(key);
      if (chars) stat.lostChars = chars;
    }
  }

  /** The key due at the first wrong press standing in a word. */
  private mistakeIn(word: number): string | null {
    return this.presses[word]?.find((press) => press.wrong)?.key ?? null;
  }

  /** Words left wrong: committed (or finished) and not entirely correct. In typing order. */
  wordMistakes(): WordMistake[] {
    const mistakes: WordMistake[] = [];
    this.words.forEach((word, index) => {
      const done = word.committed || (index === this.current && this.state === "finished");
      if (done && !isWordCorrect(word)) {
        mistakes.push({
          wordIndex: index,
          expected: word.target.join(""),
          typed: word.typedChars.join(""),
        });
      }
    });
    return mistakes;
  }

  // --- Internals ----------------------------------------------------------------------------

  /** Monotonic guard: time never runs backwards inside the engine. */
  private clamp(at: number): number {
    const value = Math.max(at, this.lastAt);
    this.lastAt = value;
    return value;
  }

  private activeElapsed(at: number): number {
    if (this.startedAt === null) return 0;
    const end = this.finishedAt ?? at;
    const pausedNow = this.pausedAt === null ? 0 : end - this.pausedAt;
    return Math.max(0, end - this.startedAt - this.pausedTotal - pausedNow);
  }

  private checkTimeUp(at: number): boolean {
    if (
      this.config.mode !== "time" ||
      this.state !== "running" ||
      this.startedAt === null ||
      this.activeElapsed(at) < this.config.durationMs
    ) {
      return false;
    }
    // End exactly on the boundary, however late the check runs.
    this.finishedAt = this.startedAt + this.pausedTotal + this.config.durationMs;
    this.finalDurationMs = this.config.durationMs;
    this.state = "finished";
    return true;
  }

  private finish(at: number): void {
    this.finalDurationMs = this.activeElapsed(at);
    this.finishedAt = at;
    this.state = "finished";
  }

  private ensureStarted(at: number): void {
    if (this.state !== "idle") return;
    this.startedAt = at;
    this.state = "running";
  }

  private resumeAt(at: number): void {
    if (this.pausedAt !== null) this.pausedTotal += at - this.pausedAt;
    this.pausedAt = null;
    this.state = "running";
    this.log.push({ type: "resume", at });
  }

  private applyInsert(text: string, at: number): ApplyResult {
    const units = graphemes(normalize(text));
    if (units.length === 0) return reject("empty");
    if (this.state === "paused") this.resumeAt(at);

    const before = this.keystrokes.length;
    for (const unit of units) {
      if (this.state === "finished") break;
      this.processUnit(unit, at);
    }
    if (this.keystrokes.length === before) return reject("empty"); // only ignored leading spaces

    this.log.push({ type: "insert", text, at });
    this.recordProgress(at);
    return { accepted: true, finished: this.state === "finished" };
  }

  private processUnit(unit: string, at: number): void {
    const word = this.words[this.current];
    if (!word) return;
    const isLastWord = this.current === this.words.length - 1;

    if (SEPARATORS.has(unit)) {
      if (word.typedChars.length === 0) return; // never skip a word by accident
      this.ensureStarted(at);
      const complete = word.typedChars.length >= word.target.length && !hasPendingLast(word);
      // Space and Enter both end a word, but only the expected one is a correct keystroke
      // (Enter at a line end in code, space elsewhere). Any separator ends the last word.
      // Ending a word that has a mistake in it is a mistake too, as in common typing tests:
      // otherwise a test typed entirely wrong would still score accuracy from its spaces.
      const rightSeparator = isLastWord || unit === word.separator;
      const correct = isWordCorrect(word) && rightSeparator;
      const due = complete ? word.separator : word.target[word.typedChars.length];
      // The mistake is on the key that was due, never on space for a slip earlier in the word.
      const extra = word.typedChars.length > word.target.length;
      const ms = this.recordKeystroke(at, correct, due, complete && rightSeparator && !extra);
      const wrong = !complete || !rightSeparator;
      // A wrong word has to be fixed first (the last one too: any separator would end it).
      const refused =
        (!correct && this.config.stopOnError) || (this.config.correctWords && !isWordCorrect(word));
      this.recordPress(due ?? word.separator, wrong, ms, false, refused);
      if (refused) return;
      word.committed = true;
      word.typedSeparator = unit;
      if (isLastWord) this.finish(at);
      else this.current++;
      return;
    }

    this.ensureStarted(at);
    const candidate = normalize(word.typed + unit);
    const after = graphemes(candidate);
    const position = after.length - 1;
    const produced = after[position];
    const expected = word.target[position];
    // Starting a new character while the previous one still awaits its diacritic leaves
    // that character permanently incomplete — the keystroke is a mistake.
    const abandonsPending = after.length > word.typedChars.length && hasPendingLast(word);
    const correct =
      !abandonsPending &&
      produced !== undefined &&
      expected !== undefined &&
      (produced === expected || isPartialGrapheme(produced, expected));

    const ms = this.recordKeystroke(at, correct, expected);
    const refused = !correct && this.config.stopOnError;
    // A letter too many was typed where the separator was due.
    this.recordPress(expected ?? word.separator, !correct, ms, position === 0, refused);
    if (refused) return;

    word.typed = candidate;
    word.typedChars = after;
    if (isLastWord && after.length >= word.target.length && !hasPendingLast(word)) {
      if (!this.config.correctWords || isWordCorrect(word)) this.finish(at);
    }
  }

  private canReturnToPreviousWord(): boolean {
    const previous = this.words[this.current - 1];
    return (
      this.config.allowReturnToPreviousWord && previous !== undefined && !isWordCorrect(previous)
    );
  }

  private applyDelete(wholeWord: boolean, at: number): ApplyResult {
    if (!this.config.allowBackspace) return reject("backspace-disabled");
    if (this.state === "idle") return reject("nothing-to-delete");
    if (this.state === "paused") this.resumeAt(at);

    const word = this.words[this.current];
    if (!word) return reject("nothing-to-delete");
    const ms = this.sinceLastAction(at);

    if (word.typed.length > 0) {
      const mistake = this.mistakeIn(this.current);
      word.typed = wholeWord ? "" : deleteLastUnit(word.typed);
      word.typedChars = graphemes(word.typed);
      this.takeBack(this.current, wholeWord, mistake, ms);
    } else if (this.canReturnToPreviousWord()) {
      this.current--;
      const previous = this.words[this.current];
      if (previous) {
        previous.committed = false;
        previous.typedSeparator = null;
        if (wholeWord) {
          previous.typed = "";
          previous.typedChars = [];
        }
      }
      this.takeBack(this.current, wholeWord, this.mistakeIn(this.current), ms);
    } else {
      return reject("nothing-to-delete");
    }

    this.backspaces++;
    this.lastCorrection = this.activeElapsed(at);
    this.previousExpected = null; // a correction breaks the letter-pair sequence
    this.log.push({ type: wholeWord ? "deleteWordBackward" : "deleteBackward", at });
    this.recordProgress(at);
    return { accepted: true, finished: false };
  }

  /** Active time since the last key or correction (none before the first key). */
  private sinceLastAction(at: number): number {
    const previous = this.keystrokes.at(-1);
    // Since the last key pressed, a correction included: backspacing isn't this key's time.
    return previous ? this.activeElapsed(at) - Math.max(previous.t, this.lastCorrection) : 0;
  }

  /** Notes a press for the cost of each key. A refused one (stop on error) is lost at once. */
  private recordPress(
    key: string,
    wrong: boolean,
    ms: number,
    first: boolean,
    refused: boolean,
  ): void {
    if (wrong) this.wrongPresses.set(key, (this.wrongPresses.get(key) ?? 0) + 1);
    const correction = this.correcting;
    this.correcting = null;
    if (refused) {
      this.loseTime(this.mistakeIn(this.current) ?? key, ms);
      return;
    }
    (this.presses[this.current] ??= []).push({ key, wrong, ms, first, correction });
  }

  /**
   * Takes deleted presses out of a word: their time and the delete's went to the mistake
   * being corrected. Deletes in a row are one correction, so going back further than the
   * mistake still counts to it; deleting with nothing wrong counts to no key.
   */
  private takeBack(word: number, all: boolean, mistake: string | null, ms: number): void {
    const presses = this.presses[word] ?? [];
    const removed = all ? presses.splice(0) : presses.splice(-1);
    const key = mistake ?? this.correcting?.key ?? null;
    this.correcting = { key };
    this.loseTime(
      key,
      removed.reduce((sum, press) => sum + press.ms, ms),
    );
  }

  private loseTime(key: string | null, ms: number): void {
    if (key !== null) this.wrongMs.set(key, (this.wrongMs.get(key) ?? 0) + ms);
  }

  /**
   * Counts one keystroke and returns the time it took. `keyCorrect`: whether the key due was
   * pressed, where that differs from the keystroke being right (ending a wrong word).
   */
  private recordKeystroke(
    at: number,
    correct: boolean,
    expected: string | undefined,
    keyCorrect = correct,
  ): number {
    const t = this.activeElapsed(at);
    const latency = this.sinceLastAction(at);
    const previous = this.keystrokes.at(-1);
    this.keystrokes.push({ t, correct });
    if (correct) this.correctKeystrokes++;
    if (expected === undefined) {
      this.previousExpected = null; // extra characters have no expected key
      return latency;
    }
    addStat(this.keyStats, expected, keyCorrect, latency);
    if (previous) this.pressTimes.push({ key: expected, ms: latency });

    // Letter pairs within a word: the previous expected character followed by this one.
    const isSeparator = SEPARATORS.has(expected);
    if (!isSeparator && this.previousExpected !== null && previous) {
      addStat(this.bigramStats, this.previousExpected + expected, correct, latency);
    }
    this.previousExpected = isSeparator ? null : expected;
    return latency;
  }

  private recordProgress(at: number): void {
    this.progress.push({
      t: this.finalDurationMs ?? this.activeElapsed(at),
      correctChars: this.speedChars(),
    });
  }

  /** Correct characters after every event before `t` (up to and including `t` if `inclusive`). */
  private correctCharsAt(t: number, inclusive: boolean): number {
    let value = 0;
    for (const point of this.progress) {
      if (inclusive ? point.t > t : point.t >= t) break;
      value = point.correctChars;
    }
    return value;
  }

  /**
   * Per-second samples (docs/TYPING_ENGINE.md §6). Windows are half-open [start, end) so a
   * keystroke on a boundary belongs to the next second; a window ending exactly at the end of
   * the test also includes that final instant.
   */
  private buildHistory(durationMs: number): SpeedSample[] {
    const windows: { start: number; end: number }[] = [];
    const fullSeconds = Math.floor(durationMs / 1000);
    for (let second = 1; second <= fullSeconds; second++) {
      windows.push({ start: (second - 1) * 1000, end: second * 1000 });
    }
    if (durationMs - fullSeconds * 1000 >= 500) {
      windows.push({ start: fullSeconds * 1000, end: durationMs });
    }

    return windows.map(({ start, end }) => {
      // Only the window that ends exactly at the end of the test includes its end instant.
      const closesTest = end === durationMs;
      const inWindow = this.keystrokes.filter(
        (stroke) => stroke.t >= start && (stroke.t < end || (closesTest && stroke.t <= end)),
      );
      return {
        second: end / 1000,
        wpm: netWpm(this.correctCharsAt(end, closesTest), end),
        raw: rawWpm(inWindow.length, end - start),
        errors: inWindow.filter((stroke) => !stroke.correct).length,
      };
    });
  }

  private wordView(word: WordState, index: number): WordView {
    const inProgress = index === this.current && !word.committed;
    const finishedHere = index === this.current && this.state === "finished";
    // typedChars is replaced (never edited in place) whenever the word's typing changes.
    const cached = this.views[index];
    if (
      cached?.typed === word.typedChars &&
      cached.committed === word.committed &&
      cached.inProgress === inProgress &&
      cached.finishedHere === finishedHere
    ) {
      return cached.view;
    }
    const view = this.buildWordView(word, index, inProgress);
    this.views[index] = {
      typed: word.typedChars,
      committed: word.committed,
      inProgress,
      finishedHere,
      view,
    };
    return view;
  }

  private buildWordView(word: WordState, index: number, inProgress: boolean): WordView {
    const pendingIndex = inProgress && hasPendingLast(word) ? word.typedChars.length - 1 : -1;
    const chars: CharView[] = word.target.map((char, position) => {
      const typed = word.typedChars[position];
      if (typed === undefined) return { char, state: word.committed ? "missed" : "untyped" };
      if (typed === char) return { char, state: "correct" };
      return { char, state: position === pendingIndex ? "pending" : "incorrect" };
    });
    for (const extra of word.typedChars.slice(word.target.length)) {
      chars.push({ char: extra, state: "extra" });
    }
    return {
      chars,
      separator: word.separator,
      indent: word.indent,
      committed: word.committed,
      correct:
        (word.committed || (index === this.current && this.state === "finished")) &&
        isWordCorrect(word),
    };
  }
}

/**
 * Replays a recorded session through a fresh engine (the server's re-scoring path). Time
 * mode tests are closed at their configured duration; returns null if the log never finishes.
 */
export function scoreEvents(
  config: EngineConfig,
  events: readonly EngineEvent[],
): TypingResult | null {
  const engine = replayEvents(config, events);
  return engine.status === "finished" ? engine.result() : null;
}

/** Replays a log into a fresh engine, closing time-mode tests at their duration. */
export function replayEvents(config: EngineConfig, events: readonly EngineEvent[]): TypingEngine {
  const engine = new TypingEngine(config);
  for (const event of events) engine.apply(event);
  if (engine.status !== "finished" && config.mode === "time") engine.tick(Number.MAX_SAFE_INTEGER);
  return engine;
}
