import type { EngineEvent } from "@typinglab/shared";

/**
 * The bridge from test submission to the race: `tests.service` reports server-scored
 * competition results here, and the race service listens. Kept dependency-free so the
 * submission path does not import the socket layer.
 */
export interface CompetitionResult {
  attemptId: string;
  userId: string;
  wpm: number;
  accuracy: number;
  correctChars: number;
  /** How long the run took, from the first keystroke. */
  durationMs: number;
  /** The text was finished before the race's time limit. */
  completed: boolean;
  verified: boolean;
}

type Listener = (result: CompetitionResult) => void | Promise<void>;
let listener: Listener | null = null;

export function onCompetitionResult(next: Listener | null): void {
  listener = next;
}

export async function reportCompetitionResult(result: CompetitionResult): Promise<void> {
  await listener?.(result);
}

/**
 * Race checks on a competition submission, run before it is scored: extra integrity flags
 * when the submitted keystrokes don't continue what was streamed live, or the live
 * progress was rejected.
 */
export interface SubmissionCheck {
  attemptId: string;
  userId: string;
  events: readonly EngineEvent[];
}

type Verifier = (check: SubmissionCheck) => string[];
let verifier: Verifier | null = null;

export function onCompetitionSubmission(next: Verifier | null): void {
  verifier = next;
}

export function checkCompetitionSubmission(check: SubmissionCheck): string[] {
  return verifier?.(check) ?? [];
}

/**
 * Whether a competition submission belongs to a ranked race (its rhythm is reviewed: see
 * `reviewRhythm`). Answered by the race service, which knows the rooms.
 */
type RankedCheck = (attemptId: string) => boolean;
let rankedCheck: RankedCheck | null = null;

export function onRankedCheck(next: RankedCheck | null): void {
  rankedCheck = next;
}

export function isRankedAttempt(attemptId: string): boolean {
  return rankedCheck?.(attemptId) ?? false;
}
