import {
  TypingEngine,
  type EngineConfig,
  type EngineSnapshot,
  type TypingResult,
} from "@typinglab/shared";

import type { InputFlag, TypingAction } from "./input-controller";

export interface SessionOptions {
  /** Monotonic clock; must share its origin with `event.timeStamp` (performance.now). */
  now?: () => number;
  /** Time mode: supplies more words before the typist runs out. */
  moreText?: () => string;
  /** How often the clock display refreshes while running. */
  tickMs?: number;
}

/** Words left ahead of the cursor before more text is appended (time mode). */
const LOOKAHEAD_WORDS = 40;

/**
 * Binds one TypingEngine to the UI: applies input actions, ticks the clock while running,
 * keeps time-mode text topped up and exposes an immutable snapshot for React. All scoring
 * stays inside the engine; this class only orchestrates.
 */
export class TypingSession {
  readonly engine: TypingEngine;
  private readonly now: () => number;
  private readonly moreText: (() => string) | undefined;
  private readonly tickMs: number;
  private readonly listeners = new Set<() => void>();
  private timer: ReturnType<typeof setInterval> | undefined;
  private snapshotCache: EngineSnapshot;
  private textCache: EngineSnapshot;
  private resultCache: TypingResult | null = null;
  private streakCount = 0;
  readonly flags = new Set<InputFlag>();

  constructor(config: EngineConfig, options: SessionOptions = {}) {
    this.engine = new TypingEngine(config);
    this.now = options.now ?? (() => performance.now());
    this.moreText = options.moreText;
    this.tickMs = options.tickMs ?? 100;
    this.topUp();
    this.snapshotCache = this.engine.snapshot(this.now());
    this.textCache = this.snapshotCache;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): EngineSnapshot => this.snapshotCache;

  /**
   * The snapshot as of the last keystroke or status change: the same object between clock
   * ticks. The text, keyboard and page render from this, so the ten ticks a second re-render
   * only what shows the clock (stats, progress), not the whole test.
   */
  getTextSnapshot = (): EngineSnapshot => this.textCache;

  get result(): TypingResult | null {
    return this.resultCache;
  }

  /** Correct characters typed in a row; a mistake resets it (display only, never scored). */
  get streak(): number {
    return this.streakCount;
  }

  /** Applies an input action. `mistake` is true when it added a keystroke error. */
  handle(action: TypingAction): { accepted: boolean; mistake: boolean } {
    const errorsBefore = this.snapshotCache.live.errors;
    const { accepted } = this.engine.apply(action);
    this.topUp();
    let mistake = false;
    // The streak is settled before listeners hear of the new snapshot, so renders agree.
    this.refresh((snapshot) => {
      mistake = snapshot.live.errors > errorsBefore;
      if (mistake) this.streakCount = 0;
      else if (accepted && action.type === "insert") this.streakCount += action.text.length;
    });
    return { accepted, mistake };
  }

  /** Per-key statistics so far (live heat board). */
  liveKeyStats() {
    return this.engine.keyStatistics();
  }

  flag(flag: InputFlag): void {
    this.flags.add(flag);
  }

  pause(): void {
    this.engine.pause(this.now());
    this.refresh();
  }

  resume(): void {
    this.engine.resume(this.now());
    this.refresh();
  }

  dispose(): void {
    this.stopTimer();
    this.listeners.clear();
  }

  /** Appends batches until enough words lie ahead (bounded, in case the source runs dry). */
  private topUp(): void {
    if (!this.moreText) return;
    for (let batch = 0; batch < 10 && this.engine.status !== "finished"; batch++) {
      if (this.engine.wordsAhead >= LOOKAHEAD_WORDS) return;
      if (!this.engine.appendText(this.moreText()).accepted) return;
    }
  }

  /**
   * A new snapshot for listeners. On a clock tick nothing typed has changed, so while the
   * test keeps its status the snapshot keeps the previous `words` and `cursor` objects: the
   * text (memoised on them) doesn't re-render ten times a second, only the clock and stats.
   */
  private refresh(beforeNotify?: (snapshot: EngineSnapshot) => void, tick = false): void {
    const now = this.now();
    this.engine.tick(now);
    if (this.engine.status === "running") this.startTimer();
    else this.stopTimer();
    if (this.engine.status === "finished" && !this.resultCache)
      this.resultCache = this.engine.result();
    const previous = this.snapshotCache;
    const next = this.engine.snapshot(now);
    this.snapshotCache =
      tick && next.status === previous.status
        ? { ...next, words: previous.words, cursor: previous.cursor }
        : {
            ...next,
            words: keepUnchanged(previous.words, next.words),
            cursor: sameCursor(previous.cursor, next.cursor),
          };
    if (!tick || next.status !== previous.status) this.textCache = this.snapshotCache;
    beforeNotify?.(this.snapshotCache);
    for (const listener of this.listeners) listener();
  }

  private startTimer(): void {
    this.timer ??= setInterval(() => {
      this.refresh(undefined, true);
    }, this.tickMs);
  }

  private stopTimer(): void {
    if (this.timer !== undefined) clearInterval(this.timer);
    this.timer = undefined;
  }
}

type WordView = EngineSnapshot["words"][number];

/**
 * The new words, with each word that hasn't changed replaced by its previous object. A
 * keystroke changes one word; keeping the rest identical lets the text re-render only that
 * word instead of every word on screen.
 */
function keepUnchanged(previous: readonly WordView[], next: WordView[]): WordView[] {
  if (previous === next) return next;
  let changed = previous.length !== next.length;
  const words = next.map((word, index) => {
    const old = previous[index];
    // The engine hands back the same object for a word typing didn't touch.
    if (old === word || (old && sameWord(old, word))) return old;
    changed = true;
    return word;
  });
  return changed ? words : (previous as WordView[]);
}

function sameWord(a: WordView, b: WordView): boolean {
  if (
    a.committed !== b.committed ||
    a.correct !== b.correct ||
    a.separator !== b.separator ||
    a.indent !== b.indent ||
    a.chars.length !== b.chars.length
  )
    return false;
  for (let index = 0; index < a.chars.length; index++) {
    const x = a.chars[index];
    const y = b.chars[index];
    if (x?.char !== y?.char || x?.state !== y?.state) return false;
  }
  return true;
}

function sameCursor(
  a: EngineSnapshot["cursor"],
  b: EngineSnapshot["cursor"],
): EngineSnapshot["cursor"] {
  return a.word === b.word && a.char === b.char ? a : b;
}
