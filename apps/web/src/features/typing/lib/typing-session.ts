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
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): EngineSnapshot => this.snapshotCache;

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
      const snapshot = this.engine.snapshot(this.now());
      if (snapshot.words.length - snapshot.cursor.word >= LOOKAHEAD_WORDS) return;
      if (!this.engine.appendText(this.moreText()).accepted) return;
    }
  }

  private refresh(beforeNotify?: (snapshot: EngineSnapshot) => void): void {
    const now = this.now();
    this.engine.tick(now);
    if (this.engine.status === "running") this.startTimer();
    else this.stopTimer();
    if (this.engine.status === "finished" && !this.resultCache)
      this.resultCache = this.engine.result();
    this.snapshotCache = this.engine.snapshot(now);
    beforeNotify?.(this.snapshotCache);
    for (const listener of this.listeners) listener();
  }

  private startTimer(): void {
    this.timer ??= setInterval(() => {
      this.refresh();
    }, this.tickMs);
  }

  private stopTimer(): void {
    if (this.timer !== undefined) clearInterval(this.timer);
    this.timer = undefined;
  }
}
