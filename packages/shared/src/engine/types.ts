/** Public types of the typing engine. Semantics: docs/TYPING_ENGINE.md. */

export type EngineMode = "time" | "words";

export interface EngineConfig {
  /** Target text; words are separated by ASCII spaces. */
  text: string;
  /** "time": ends after `durationMs` of active typing. "words": ends with the last word. */
  mode: EngineMode;
  /** Required for time mode. */
  durationMs?: number;
  /** Incorrect inserts are counted but not applied; the cursor waits. Default false. */
  stopOnError?: boolean;
  /**
   * Every word must be typed right to move on (races): a separator after a wrong word is a
   * mistake that doesn't advance, and the last word ends the test only once it is right.
   * Default false.
   */
  correctWords?: boolean;
  /** False for the no-backspace challenge. Default true. */
  allowBackspace?: boolean;
  /** Backspace at a word start may re-enter the previous word if it is incorrect. Default true. */
  allowReturnToPreviousWord?: boolean;
  /** Pause/resume support (practice, lessons). Never for timed tests or races. Default false. */
  allowPause?: boolean;
  /** Reverse typing: each word is typed last character first. Default false. */
  reverseWords?: boolean;
}

/** Recorded actions; replaying them reproduces a session exactly. `at` is monotonic ms. */
export type EngineEvent =
  | { type: "insert"; text: string; at: number }
  | { type: "deleteBackward"; at: number }
  | { type: "deleteWordBackward"; at: number }
  | { type: "pause"; at: number }
  | { type: "resume"; at: number }
  | { type: "append"; text: string };

export type EngineStatus = "idle" | "running" | "paused" | "finished";

export type RejectReason =
  | "finished"
  | "time-up"
  | "backspace-disabled"
  | "nothing-to-delete"
  | "pause-not-allowed"
  | "not-running"
  | "not-paused"
  | "empty";

export interface ApplyResult {
  accepted: boolean;
  reason?: RejectReason;
  /** The action ended the test (or the clock had already run out). */
  finished: boolean;
}

export type CharState = "correct" | "incorrect" | "pending" | "untyped" | "missed" | "extra";

export interface CharView {
  char: string;
  state: CharState;
}

export interface WordView {
  /** In typing order (for reversed words: last character first). */
  chars: CharView[];
  /** What follows the word: space, or Enter at a line end. */
  separator: " " | "\n";
  /** Display-only indentation before the word (code). */
  indent: string;
  /** A space was typed after this word. */
  committed: boolean;
  /** Committed (or finished) and entirely correct. */
  correct: boolean;
}

export interface Cursor {
  word: number;
  /** Index into the word's displayed characters where the next character goes. */
  char: number;
}

export interface CharacterCounts {
  correctChars: number;
  incorrectChars: number;
  extraChars: number;
  missedChars: number;
}

export interface KeystrokeCounts {
  keystrokes: number;
  correctKeystrokes: number;
  errors: number;
  backspaces: number;
}

export interface LiveStats {
  wpm: number;
  rawWpm: number;
  accuracy: number;
  errors: number;
}

export interface EngineSnapshot {
  status: EngineStatus;
  words: WordView[];
  cursor: Cursor;
  elapsedMs: number;
  /** Time mode only. */
  remainingMs: number | null;
  /** 0..1: time used (time mode) or words done (words mode). */
  progress: number;
  live: LiveStats;
}

export interface SpeedSample {
  /** Active seconds at the end of this sample (the last may be fractional). */
  second: number;
  /** Cumulative net WPM at that moment. */
  wpm: number;
  /** Raw WPM within this second only. */
  raw: number;
  /** Incorrect keystrokes within this second. */
  errors: number;
}

/** A word that was finished with mistakes (characters in typing order). */
export interface WordMistake {
  wordIndex: number;
  expected: string;
  typed: string;
}

export interface KeyStat {
  presses: number;
  errors: number;
  totalLatencyMs: number;
  /*
   * Final results only (a running test can't know them); absent when zero, and from
   * results saved before they were measured.
   */
  /** Times the character was skipped: its word was finished without it. */
  missed?: number | undefined;
  /** Presses that took over twice the test's median press. */
  hesitations?: number | undefined;
  /** Presses with a time, their sum and sum of squares (each capped at 3 medians). */
  timed?: number | undefined;
  cappedMs?: number | undefined;
  cappedSquaredMs?: number | undefined;
  /*
   * What the key cost (docs/TYPING_ENGINE.md §7.1). `slow` is on every key of a measured
   * result, even at zero, so older results can be told apart; the rest only when not zero.
   */
  /** Right presses that took unusually long. */
  slow?: number | undefined;
  /** Wrong presses where this key was due, an extra letter before a space included. */
  wrong?: number | undefined;
  /** Time over a usual press, in the slow presses. */
  slowMs?: number | undefined;
  /** Time lost to this key's mistakes: wrong presses, corrections and what they deleted. */
  wrongMs?: number | undefined;
  /** Characters typed that earned no speed, in words left wrong because of this key. */
  lostChars?: number | undefined;
}

export interface TypingResult extends CharacterCounts, KeystrokeCounts {
  mode: EngineMode;
  durationMs: number;
  wpm: number;
  rawWpm: number;
  cpm: number;
  rawCpm: number;
  accuracy: number;
  consistency: number;
  wordsCompleted: number;
  history: SpeedSample[];
  /** Keyed by the expected character. */
  keyStats: Record<string, KeyStat>;
  /** Keyed by two expected characters typed in a row within a word (e.g. "th"). */
  bigramStats: Record<string, KeyStat>;
  /** Words left wrong at the end. */
  mistakes: WordMistake[];
}
