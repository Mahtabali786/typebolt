import {
  finishedFairly,
  graphemes,
  RACE_LIMITS,
  TypingEngine,
  typedCharCount,
  type EngineConfig,
  type EngineEvent,
} from "@typinglab/shared";

/**
 * One player's live race, rebuilt on the server from their keystrokes. Each progress batch
 * is checked and replayed against the exact issued text, so the live standings come from
 * the server's own engine, never from a client's claimed position or speed.
 *
 * What is checked (each failure rejects the player's live progress for the rest of the
 * race, and their final result is then not verified):
 * - events arrive in order (`from` continues the stream; repeats must be identical);
 * - timestamps never go backwards, and only keystroke events are allowed (no text appends,
 *   no pauses, no pasted blocks);
 * - every event is accepted by the engine (a sequence the client's own engine would never
 *   have produced is malformed);
 * - nothing is typed before the race starts on the server's clock;
 * - the keystrokes claim no more time than has passed on the server's clock, and no more
 *   characters than a human could type in that time.
 *
 * These checks bound what a client can claim; they cannot prove that a person typed it.
 */

/** A single insert longer than this is a paste, not a keystroke or an IME commit. */
const MAX_INSERT_GRAPHEMES = 40;

export type ProgressOutcome = { ok: true; received: number } | { ok: false; reason: string };

export interface LiveStats {
  /** 0–1 share of the text typed right: the racer's place on the track and in the order. */
  progress: number;
  /** 0–1 share of the text typed, right or wrong: where their caret is. */
  typed: number;
  wpm: number;
  accuracy: number;
  finished: boolean;
  /**
   * Server time the batch that completed the text arrived, if enough of it was typed right
   * for that to count as finishing (`finishedFairly`); null otherwise.
   */
  finishedAt: number | null;
  rejected: boolean;
}

export class LiveTracker {
  private readonly engine: TypingEngine;
  private readonly received: EngineEvent[] = [];
  private insertedChars = 0;
  private firstAt: number | null = null;
  private lastAt: number | null = null;
  private finishedAt: number | null = null;
  /** Why the live progress was rejected; null while it is valid. */
  rejection: string | null = null;
  /** Characters typed before the first mistake; null while there has been none. */
  cleanChars: number | null = null;

  constructor(
    config: EngineConfig,
    private readonly textLength: number,
    private readonly startsAt: number,
  ) {
    this.engine = new TypingEngine(config);
  }

  get count(): number {
    return this.received.length;
  }

  accept(from: number, events: readonly EngineEvent[], now: number): ProgressOutcome {
    if (this.rejection) return { ok: false, reason: this.rejection };
    const tolerance = RACE_LIMITS.progressToleranceMs;
    if (now < this.startsAt - tolerance) return this.reject("Typing before the race started");
    // A gap (a batch was lost): tell the client where to resume.
    if (from > this.received.length) return { ok: true, received: this.received.length };

    // A resend overlapping what we already hold must repeat it exactly.
    const overlap = Math.min(this.received.length - from, events.length);
    for (let index = 0; index < overlap; index++) {
      if (JSON.stringify(events[index]) !== JSON.stringify(this.received[from + index])) {
        return this.reject("Progress conflicts with earlier progress");
      }
    }

    for (const event of events.slice(overlap)) {
      if (event.type === "append" || event.type === "pause" || event.type === "resume") {
        return this.reject("Unexpected event in a race");
      }
      if (this.lastAt !== null && event.at < this.lastAt) {
        return this.reject("Keystroke times go backwards");
      }
      if (event.type === "insert") {
        const length = graphemes(event.text).length;
        if (length > MAX_INSERT_GRAPHEMES) return this.reject("Pasted text");
        this.insertedChars += length;
      }
      const clean = this.cleanChars === null ? this.typedChars() : null;
      if (!this.engine.apply(event).accepted) return this.reject("Malformed keystroke sequence");
      if (clean !== null && this.engine.snapshot(event.at).live.errors > 0) {
        this.cleanChars = clean;
      }
      this.received.push(event);
      this.firstAt ??= event.at;
      this.lastAt = event.at;
    }

    const elapsed = Math.max(0, now - this.startsAt);
    if (this.lastAt !== null && this.firstAt !== null) {
      // The client's keystroke clock can't run ahead of the server's clock.
      if (this.lastAt - this.firstAt > elapsed + tolerance) {
        return this.reject("Keystrokes claim more time than has passed");
      }
    }
    // Nor can anyone type faster than humanly possible since the start.
    const possible = (RACE_LIMITS.maxCharsPerSecond * (elapsed + tolerance)) / 1000;
    if (this.insertedChars > possible) return this.reject("Typing faster than humanly possible");

    if (this.engine.status === "finished" && this.finishedAt === null) this.finishedAt = now;
    return { ok: true, received: this.received.length };
  }

  /**
   * Whether a submitted event log continues what was streamed live. A run can't be swapped
   * for a different one after the fact.
   */
  continuedBy(submitted: readonly EngineEvent[]): boolean {
    if (submitted.length < this.received.length) return false;
    return this.received.every(
      (event, index) => JSON.stringify(event) === JSON.stringify(submitted[index]),
    );
  }

  /** Characters typed right so far: what the speed chart counts, as the result's speed does. */
  correctChars(): number {
    return this.engine.counts().correctChars;
  }

  /** Characters typed so far (each passed word plus its separator, and the current word). */
  typedChars(): number {
    return typedCharCount(this.engine.snapshot(this.lastAt ?? 0));
  }

  stats(): LiveStats {
    const snapshot = this.engine.snapshot(this.lastAt ?? 0);
    const started = this.received.length > 0;
    const share = (chars: number) =>
      this.textLength > 0 ? Math.min(1, Math.max(0, chars / this.textLength)) : 0;
    // Only right characters move a racer forward: wrong words typed at speed don't.
    const correct = this.engine.counts().correctChars;
    return {
      progress: share(correct),
      typed: share(typedCharCount(snapshot)),
      wpm: started ? Math.round(snapshot.live.wpm) : 0,
      accuracy: started ? Math.round(snapshot.live.accuracy * 10) / 10 : 100,
      finished: this.engine.status === "finished",
      finishedAt:
        this.finishedAt !== null && finishedFairly(correct, this.textLength)
          ? this.finishedAt
          : null,
      rejected: this.rejection !== null,
    };
  }

  private reject(reason: string): ProgressOutcome {
    this.rejection = reason;
    return { ok: false, reason };
  }
}
